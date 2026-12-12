"use server";

import { Resend } from "resend";
import { verifyUnsubscribeToken } from "@/lib/unsubscribe";

export type UnsubscribeState =
  | { status: "idle" }
  | { status: "success" }
  | { status: "error"; message: string };

export async function processUnsubscribe(
  _prev: UnsubscribeState,
  formData: FormData
): Promise<UnsubscribeState> {
  const email = formData.get("email")?.toString().trim() ?? "";
  const token = formData.get("token")?.toString().trim() ?? "";

  if (!email || !token) {
    return { status: "error", message: "Invalid unsubscribe link." };
  }

  if (!verifyUnsubscribeToken(email, token)) {
    return { status: "error", message: "This unsubscribe link is invalid or has expired." };
  }

  const apiKey     = process.env.RESEND_API_KEY;
  const audienceId = process.env.RESEND_AUDIENCE_ID;

  if (apiKey && audienceId) {
    try {
      const resend = new Resend(apiKey);

      // Direct lookup by email — listing only sees the first audience page,
      // so unsubscribes silently failed once the audience outgrew it.
      const result = await resend.contacts.get({ audienceId, email: email.toLowerCase() });
      if (result.error) {
        if (result.error.name !== "not_found" && result.error.statusCode !== 404) {
          console.error("[unsubscribe] Contact lookup failed:", result.error.name, result.error.message);
        }
      } else if (result.data?.id) {
        const updated = await resend.contacts.update({
          audienceId,
          id: result.data.id,
          unsubscribed: true,
        });
        if (updated.error) {
          console.error("[unsubscribe] Update failed:", updated.error.name, updated.error.message);
        }
      }
    } catch (err) {
      console.error("[unsubscribe] Resend error:", err);
      // Still confirm success to the user — manual cleanup can follow
    }
  }

  return { status: "success" };
}
