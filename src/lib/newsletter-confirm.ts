import { createHmac, timingSafeEqual } from "crypto";

// Double opt-in confirmation tokens for the newsletter.
//
// A subscription only becomes real (Resend Audience contact, welcome email,
// owner notification) after the address owner clicks the confirmation link
// and presses the confirm button. Bots submitting fake or third-party
// addresses therefore never create contacts or trigger those emails.
//
// Token format: "<expiryUnixSeconds>.<hmacHex>"
// The HMAC is domain-separated ("newsletter-confirm:v1:") so it can never be
// replayed as an unsubscribe token or vice versa. The signing key is
// UNSUBSCRIBE_SECRET when set, otherwise RESEND_API_KEY (already a real
// server-side secret) — never a hard-coded fallback, because this repo is
// public and a known default would let bots forge confirmations.

export const CONFIRM_TOKEN_TTL_MS = 48 * 60 * 60 * 1000;
export const MIN_FILL_TIME_MS = 1500;

function signingKey(): string | null {
  // An empty/whitespace env var must not become the HMAC key — that would be
  // a guessable key and let anyone forge confirmations. Treat as unset.
  const configured = process.env.UNSUBSCRIBE_SECRET?.trim();
  if (configured) return configured;
  const fallback = process.env.RESEND_API_KEY?.trim();
  return fallback ? fallback : null;
}

export function hasConfirmationSigningKey(): boolean {
  return signingKey() !== null;
}

function sign(email: string, expirySeconds: number, key: string): string {
  return createHmac("sha256", key)
    .update(`newsletter-confirm:v1:${email.toLowerCase()}:${expirySeconds}`)
    .digest("hex");
}

export function generateConfirmationToken(
  email: string,
  now: number = Date.now()
): string | null {
  const key = signingKey();
  if (!key) return null;
  const expirySeconds = Math.floor((now + CONFIRM_TOKEN_TTL_MS) / 1000);
  return `${expirySeconds}.${sign(email, expirySeconds, key)}`;
}

export function verifyConfirmationToken(
  email: string,
  token: string,
  now: number = Date.now()
): boolean {
  const key = signingKey();
  if (!key || !email || !token) return false;

  const dot = token.indexOf(".");
  if (dot <= 0) return false;
  const expirySeconds = Number(token.slice(0, dot));
  const signature = token.slice(dot + 1);
  if (!Number.isInteger(expirySeconds) || !/^[0-9a-f]{64}$/.test(signature)) {
    return false;
  }
  if (expirySeconds * 1000 < now) return false;
  // We only ever issue 48h tokens; reject far-future expiries outright.
  if (expirySeconds * 1000 > now + CONFIRM_TOKEN_TTL_MS + 5 * 60 * 1000) {
    return false;
  }

  const expected = sign(email, expirySeconds, key);
  return timingSafeEqual(
    Buffer.from(expected, "utf8"),
    Buffer.from(signature, "utf8")
  );
}

export function normaliseEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

// Stricter than a bare "something@something.something": no spaces, no empty
// or dot-edged local part, domain labels must be valid, TLD at least 2 chars.
export function isValidEmail(email: string): boolean {
  if (!email || email.length > 254) return false;
  const at = email.lastIndexOf("@");
  if (at <= 0 || at === email.length - 1) return false;
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  if (local.length > 64) return false;
  if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)) return false;
  if (local.startsWith(".") || local.endsWith(".") || local.includes("..")) {
    return false;
  }
  const labels = domain.split(".");
  if (labels.length < 2) return false;
  for (const label of labels) {
    if (label.length > 63) return false;
    if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label)) return false;
  }
  // TLDs are alphabetic (or punycode xn--…); "a@b.123" is not an address.
  const tld = labels[labels.length - 1];
  return /^[a-z]{2,}$/.test(tld) || /^xn--[a-z0-9-]+$/.test(tld);
}

// True when the form was submitted implausibly fast after rendering, a
// classic scripted-submission signal. Missing/garbled timestamps are not
// treated as bot evidence on their own — double opt-in is the real gate.
export function isTooFast(startedAtRaw: string, now: number = Date.now()): boolean {
  const startedAt = Number(startedAtRaw);
  if (!Number.isFinite(startedAt) || startedAt <= 0) return false;
  const elapsed = now - startedAt;
  return elapsed >= 0 && elapsed < MIN_FILL_TIME_MS;
}
