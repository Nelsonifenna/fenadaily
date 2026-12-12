import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { verifyUnsubscribeToken } from "@/lib/unsubscribe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// One-click unsubscribe endpoint (RFC 8058). The List-Unsubscribe header in
// newsletter emails points here with List-Unsubscribe-Post, and mailbox
// providers such as Gmail POST to this URL directly when the reader uses
// their unsubscribe button. The human-facing /unsubscribe page cannot
// process that POST, so declaring one-click without this route made the
// header promise something that failed — itself a deliverability problem.
//
// The signed token in the query string is the capability; the POST body
// ("List-Unsubscribe=One-Click") carries no information we need. A GET is
// never treated as an unsubscribe, so link scanners cannot remove anyone.
export async function POST(request: NextRequest) {
  const email = (request.nextUrl.searchParams.get("email") ?? "").trim().toLowerCase();
  const token = (request.nextUrl.searchParams.get("token") ?? "").trim();

  if (!email || !token || !verifyUnsubscribeToken(email, token)) {
    return new NextResponse("Invalid unsubscribe link.", { status: 400 });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const audienceId = process.env.RESEND_AUDIENCE_ID;
  if (!apiKey || !audienceId) {
    console.error("[unsubscribe] RESEND_API_KEY or RESEND_AUDIENCE_ID not set; cannot process one-click unsubscribe.");
    return new NextResponse("Unsubscribe is temporarily unavailable.", { status: 503 });
  }

  try {
    const resend = new Resend(apiKey);
    const result = await resend.contacts.get({ audienceId, email });
    if (result.error) {
      if (result.error.name === "not_found" || result.error.statusCode === 404) {
        // Not in the audience (e.g. one-click from a confirmation email
        // before subscribing): nothing to remove, still a success.
        return new NextResponse("Unsubscribed.", { status: 200 });
      }
      console.error("[unsubscribe] One-click contact lookup failed:", result.error.name, result.error.message);
      return new NextResponse("Unsubscribe failed. Please try again.", { status: 502 });
    }

    if (result.data?.id && !result.data.unsubscribed) {
      const updated = await resend.contacts.update({
        audienceId,
        id: result.data.id,
        unsubscribed: true,
      });
      if (updated.error) {
        console.error("[unsubscribe] One-click update failed:", updated.error.name, updated.error.message);
        return new NextResponse("Unsubscribe failed. Please try again.", { status: 502 });
      }
    }

    return new NextResponse("Unsubscribed.", { status: 200 });
  } catch (err) {
    console.error("[unsubscribe] One-click error:", err);
    return new NextResponse("Unsubscribe failed. Please try again.", { status: 502 });
  }
}
