import { headers } from "next/headers";

// Best-effort in-memory rate limiter for Server Actions.
//
// Serverless functions are ephemeral and not shared across regions or cold
// starts, so this is not a hard distributed guarantee — but it meaningfully
// raises the cost of scripted abuse (form spam, newsletter email-bombing of
// third parties, Resend quota exhaustion) against a single warm instance at
// zero added infrastructure. Swap for Vercel KV/Upstash if stricter,
// cross-instance limits are ever needed.
const buckets = new Map<string, { count: number; resetAt: number }>();

// Safety cap so a burst of distinct IPs can't grow this map without bound.
const MAX_TRACKED_KEYS = 5000;

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || now > bucket.resetAt) {
    if (buckets.size >= MAX_TRACKED_KEYS) {
      // Evict expired buckets, then oldest — never clear everything, or a
      // burst of distinct keys would reset every limit including the
      // global newsletter cap.
      for (const [k, b] of buckets) {
        if (now > b.resetAt) buckets.delete(k);
      }
      while (buckets.size >= MAX_TRACKED_KEYS) {
        const oldest = buckets.keys().next().value;
        if (oldest === undefined) break;
        buckets.delete(oldest);
      }
    }
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (bucket.count >= limit) return false;
  bucket.count++;
  return true;
}

export async function getClientIp(): Promise<string> {
  const hdrs = await headers();
  // Prefer the platform-set header. In x-forwarded-for the FIRST entry can
  // be spoofed by the client (proxies append), so the LAST entry is the one
  // the platform actually observed.
  const realIp = hdrs.get("x-real-ip");
  if (realIp) return realIp.trim();
  const forwardedFor = hdrs.get("x-forwarded-for");
  if (forwardedFor) {
    const parts = forwardedFor.split(",").map((part) => part.trim()).filter(Boolean);
    if (parts.length) return parts[parts.length - 1];
  }
  return "unknown";
}
