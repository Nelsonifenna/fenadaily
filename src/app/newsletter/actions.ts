"use server";

import { Resend } from "resend";
import { generateUnsubscribeToken } from "@/lib/unsubscribe";
import { buildWelcomeEmail } from "@/lib/welcome-email";
import { rateLimit, getClientIp } from "@/lib/rate-limit";
import {
  generateConfirmationToken,
  verifyConfirmationToken,
  normaliseEmail,
  isValidEmail,
  isTooFast,
} from "@/lib/newsletter-confirm";

// Double opt-in flow:
//   subscribeNewsletter  -> validates, rate-limits, emails a signed
//                           confirmation link. Creates NO contact and sends
//                           NO welcome/owner email yet.
//   confirmNewsletter    -> only after the address owner confirms do we add
//                           the Resend Audience contact, send the welcome
//                           email and notify the owner.
// Bot submissions of fake/third-party addresses therefore never pollute the
// audience or the owner's inbox; at most one confirmation email is sent,
// capped per IP, per address and globally (best-effort, in-memory).

export type NewsletterState =
  | { status: "idle" }
  | { status: "pending" }
  | { status: "error"; message: string };

export type ConfirmState =
  | { status: "idle" }
  | { status: "success" }
  | { status: "error"; message: string };

const OWNER_EMAIL = "fenadaily@gmail.com";
const FROM_EMAIL = process.env.RESEND_FROM_EMAIL ?? "Fena Daily <onboarding@resend.dev>";
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.fenadaily.com").replace(/\/+$/, "");

type ResendContact = { id: string; email: string; unsubscribed: boolean };

// Visible unsubscribe links go to the confirmation page; the List-Unsubscribe
// header points at the one-click POST endpoint (RFC 8058), because mailbox
// providers POST to that URL directly and the page cannot process it.
function unsubscribeUrls(email: string): { page: string; oneClick: string } {
  const token = generateUnsubscribeToken(email);
  const query = `email=${encodeURIComponent(email)}&token=${token}`;
  return {
    page: `${SITE_URL}/unsubscribe?${query}`,
    oneClick: `${SITE_URL}/api/unsubscribe?${query}`,
  };
}

// The Resend SDK does NOT throw on API errors — it resolves with
// { data: null, error }. Every call must check `error`, otherwise a
// rejected send looks like success (subscriber told to check an inbox
// nothing was sent to; welcome/owner emails fired for a contact that was
// never created).
type Lookup =
  | { kind: "found"; contact: ResendContact }
  | { kind: "missing" }
  | { kind: "error" };

async function findContact(
  resend: Resend,
  audienceId: string,
  email: string
): Promise<Lookup> {
  // Direct lookup by email — the old list-and-scan approach only saw the
  // first page of the audience, so duplicates slipped through once the
  // audience grew past one page.
  const result = await resend.contacts.get({ audienceId, email });
  if (result.error) {
    if (result.error.name === "not_found" || result.error.statusCode === 404) {
      return { kind: "missing" };
    }
    console.error("[newsletter] Contact lookup failed:", result.error.name, result.error.message);
    return { kind: "error" };
  }
  return result.data?.id
    ? { kind: "found", contact: result.data }
    : { kind: "missing" };
}

function buildConfirmationEmail(
  confirmUrl: string,
  unsubscribeUrl: string
): { html: string; text: string } {
  // Plain-text alternative alongside the HTML: text-only or HTML-only mail
  // is a classic spam-filter signal, and the two parts must carry the same
  // message and links. Wording states who is writing, why the recipient got
  // this, and what happens if it was not them — no urgency or sales language.
  const text = [
    "Fena Daily newsletter: please confirm your subscription",
    "",
    "Hello,",
    "",
    "You are receiving this email because this address was entered in the",
    "newsletter signup form at fenadaily.com. To finish subscribing to the",
    "Fena Daily newsletter, open this link:",
    "",
    confirmUrl,
    "",
    "The link expires in 48 hours. Until you confirm, you are not subscribed",
    "and we will not send you the newsletter.",
    "",
    "If you did not sign up, you do not need to do anything: ignore this",
    "email and you will not be subscribed. If this address was subscribed",
    `before and you want to stop Fena Daily emails, unsubscribe here: ${unsubscribeUrl}`,
    "",
    "Questions? Reply to this email or visit https://www.fenadaily.com/contact",
    "",
    "Fena Daily",
    "https://www.fenadaily.com",
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting"><title>Confirm your Fena Daily subscription</title></head>
<body style="margin:0;padding:24px;background-color:#f4efe4;font-family:Arial,Helvetica,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;">Confirm your Fena Daily newsletter subscription. The link expires in 48 hours.</div>
  <table cellpadding="0" cellspacing="0" role="presentation" width="100%" style="max-width:520px;margin:0 auto;background-color:#fbf8f1;border:1px solid #e7dfcf;border-radius:12px;">
    <tr><td style="padding:28px;">
      <p style="margin:0 0 8px;font-size:22px;font-weight:700;color:#22262e;">Fena Daily<span style="color:#d97706;">.</span></p>
      <p style="margin:0 0 12px;font-size:16px;font-weight:700;color:#22262e;">Confirm your subscription</p>
      <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#444a54;">You are receiving this email because this address was entered in the newsletter signup form at fenadaily.com. Press the button below to finish subscribing to the Fena Daily newsletter.</p>
      <p style="margin:0 0 20px;"><a href="${confirmUrl}" style="display:inline-block;background-color:#fbbf24;color:#22262e;font-size:14px;font-weight:700;text-decoration:none;padding:12px 24px;border-radius:999px;">Confirm subscription</a></p>
      <p style="margin:0 0 20px;font-size:12px;line-height:1.6;color:#666e79;">If the button does not work, copy this link into your browser:<br><a href="${confirmUrl}" style="color:#92400e;word-break:break-all;">${confirmUrl}</a></p>
      <p style="margin:0 0 12px;font-size:12px;line-height:1.6;color:#666e79;">The link expires in 48 hours. Until you confirm, you are not subscribed and we will not send you the newsletter. If you did not sign up, ignore this email and you will not be subscribed.</p>
      <p style="margin:0;font-size:12px;line-height:1.6;color:#666e79;">Questions? Reply to this email or visit <a href="${SITE_URL}/contact" style="color:#92400e;">fenadaily.com/contact</a>. <a href="${unsubscribeUrl}" style="color:#92400e;">Unsubscribe</a></p>
    </td></tr>
  </table>
</body>
</html>`;

  return { html, text };
}

export async function subscribeNewsletter(
  _prev: NewsletterState,
  formData: FormData
): Promise<NewsletterState> {
  const email = normaliseEmail(formData.get("email")?.toString() ?? "");

  // Honeypot + fill-time: pretend the usual "check your inbox" outcome so
  // bots learn nothing, but send nothing.
  const honeypot = formData.get("website")?.toString().trim() ?? "";
  if (honeypot || isTooFast(formData.get("startedAt")?.toString() ?? "")) {
    return { status: "pending" };
  }

  if (!email) {
    return { status: "error", message: "Please enter your email address." };
  }
  if (!isValidEmail(email)) {
    return { status: "error", message: "Please enter a valid email address." };
  }

  const ip = await getClientIp();
  if (
    !rateLimit(`newsletter:${ip}`, 5, 10 * 60 * 1000) ||
    !rateLimit(`newsletter-email:${email}`, 3, 60 * 60 * 1000) ||
    !rateLimit("newsletter-global", 60, 60 * 60 * 1000)
  ) {
    return { status: "error", message: "Too many attempts. Please try again in a few minutes." };
  }

  const apiKey = process.env.RESEND_API_KEY;
  const token = generateConfirmationToken(email);
  if (!apiKey || !token) {
    // Fail closed: without a signing key we cannot run double opt-in safely,
    // and subscribing without it is exactly what bots exploited.
    console.error("[newsletter] RESEND_API_KEY not set; cannot send confirmation.");
    return { status: "error", message: "Subscriptions are temporarily unavailable. Please try again later." };
  }

  try {
    const resend = new Resend(apiKey);
    const audienceId = process.env.RESEND_AUDIENCE_ID;

    if (audienceId) {
      const lookup = await findContact(resend, audienceId, email);
      if (lookup.kind === "error") {
        return { status: "error", message: "Something went wrong. Please try again." };
      }
      if (lookup.kind === "found" && !lookup.contact.unsubscribed) {
        // Already subscribed: same generic response, no email sent, so the
        // form never reveals whether an address is on the list.
        return { status: "pending" };
      }
      // An unsubscribed contact falls through: confirming re-subscribes them.
    }

    const confirmUrl = `${SITE_URL}/newsletter/confirm?email=${encodeURIComponent(email)}&token=${token}`;
    const unsubscribe = unsubscribeUrls(email);
    const { html, text } = buildConfirmationEmail(confirmUrl, unsubscribe.page);
    const sent = await resend.emails.send({
      from: FROM_EMAIL,
      to: email,
      replyTo: OWNER_EMAIL,
      subject: "Please confirm your Fena Daily newsletter subscription",
      headers: {
        "List-Unsubscribe": `<${unsubscribe.oneClick}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
      tags: [{ name: "category", value: "newsletter-confirmation" }],
      html,
      text,
    });
    if (sent.error) {
      console.error("[newsletter] Confirmation email failed:", sent.error.name, sent.error.message);
      return { status: "error", message: "Something went wrong. Please try again." };
    }

    return { status: "pending" };
  } catch (err) {
    console.error("[newsletter] Resend error:", err);
    return { status: "error", message: "Something went wrong. Please try again." };
  }
}

export async function confirmNewsletter(
  _prev: ConfirmState,
  formData: FormData
): Promise<ConfirmState> {
  const email = normaliseEmail(formData.get("email")?.toString() ?? "");
  const token = formData.get("token")?.toString().trim() ?? "";

  if (!email || !isValidEmail(email) || !verifyConfirmationToken(email, token)) {
    return {
      status: "error",
      message: "This confirmation link is invalid or has expired. Please subscribe again to get a fresh link.",
    };
  }

  const ip = await getClientIp();
  if (!rateLimit(`newsletter-confirm:${ip}`, 10, 10 * 60 * 1000)) {
    return { status: "error", message: "Too many attempts. Please try again in a few minutes." };
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("[newsletter] RESEND_API_KEY not set; cannot confirm subscription.");
    return { status: "error", message: "Subscriptions are temporarily unavailable. Please try again later." };
  }

  const audienceId = process.env.RESEND_AUDIENCE_ID;
  if (!audienceId) {
    // Without an audience there is no record of the subscription, so every
    // replay of the link would re-send welcome + owner emails. Fail closed.
    console.error("[newsletter] RESEND_AUDIENCE_ID not set; cannot confirm subscription.");
    return { status: "error", message: "Subscriptions are temporarily unavailable. Please try again later." };
  }

  try {
    const resend = new Resend(apiKey);

    const lookup = await findContact(resend, audienceId, email);
    if (lookup.kind === "error") {
      return { status: "error", message: "Something went wrong. Please try again." };
    }
    if (lookup.kind === "found" && !lookup.contact.unsubscribed) {
      // Replay of an already-used link: succeed quietly, send nothing again.
      return { status: "success" };
    }

    const write =
      lookup.kind === "found"
        ? await resend.contacts.update({ audienceId, id: lookup.contact.id, unsubscribed: false })
        : await resend.contacts.create({ email, audienceId, unsubscribed: false });
    if (write.error) {
      // Double-confirm race: the other request may have created the contact
      // first. If they are now subscribed, this is a replay — no emails.
      const recheck = await findContact(resend, audienceId, email);
      if (recheck.kind === "found" && !recheck.contact.unsubscribed) {
        return { status: "success" };
      }
      console.error("[newsletter] Contact write failed:", write.error.name, write.error.message);
      return { status: "error", message: "Something went wrong. Please try again." };
    }

    // Contact is recorded — that is the subscription. Welcome/owner emails
    // are checked and logged on failure, and carry idempotency keys derived
    // from the token so a double-submit cannot send either twice.
    const idempotencyBase = `newsletter-confirm-${token.split(".")[1]}`;
    const unsubscribe = unsubscribeUrls(email);
    const { html, text } = buildWelcomeEmail({ siteUrl: SITE_URL, unsubscribeUrl: unsubscribe.page });
    const welcome = await resend.emails.send(
      {
        from: FROM_EMAIL,
        to: email,
        replyTo: OWNER_EMAIL,
        subject: "Welcome to the Fena Daily newsletter",
        headers: {
          "List-Unsubscribe": `<${unsubscribe.oneClick}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
        tags: [{ name: "category", value: "newsletter-welcome" }],
        html,
        text,
      },
      { idempotencyKey: `${idempotencyBase}-welcome` }
    );
    if (welcome.error) {
      console.error("[newsletter] Welcome email failed:", welcome.error.name, welcome.error.message);
    }

    const owner = await resend.emails.send(
      {
        from: FROM_EMAIL,
        to: OWNER_EMAIL,
        replyTo: email,
        subject: "New confirmed Fena Daily newsletter subscriber",
        tags: [{ name: "category", value: "owner-notification" }],
        text: `A new subscriber confirmed their Fena Daily newsletter subscription: ${email}`,
      },
      { idempotencyKey: `${idempotencyBase}-owner` }
    );
    if (owner.error) {
      console.error("[newsletter] Owner notification failed:", owner.error.name, owner.error.message);
    }

    return { status: "success" };
  } catch (err) {
    console.error("[newsletter] Confirm error:", err);
    return { status: "error", message: "Something went wrong. Please try again." };
  }
}
