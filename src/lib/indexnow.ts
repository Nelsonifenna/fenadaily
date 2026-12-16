// IndexNow notifies Bing, Yandex and other participating engines when a
// URL is new or changed. Google does not participate and has no ping API,
// so this never substitutes for the sitemap. The key is public by design:
// the same value is served at /<key>.txt so engines can verify ownership.
export const INDEXNOW_KEY = "67578cd619834e913acd9ced99df1d2d";

const submitted = new Map<string, number>();
const RESUBMIT_AFTER_MS = 24 * 60 * 60 * 1000;

// Submit only recently changed article URLs, at most once per URL per day
// per server instance. Failures are swallowed: discovery must never break
// the sitemap response that triggered this.
export async function submitRecentArticlesToIndexNow(
  entries: { url: string; lastModified?: Date }[],
  siteUrl: string,
): Promise<void> {
  const now = Date.now();
  const recent = entries.filter(
    (e) =>
      e.url.includes("/article/") &&
      e.lastModified &&
      now - e.lastModified.getTime() >= 0 &&
      now - e.lastModified.getTime() < 48 * 60 * 60 * 1000 &&
      now - (submitted.get(e.url) ?? 0) > RESUBMIT_AFTER_MS,
  );
  if (recent.length === 0) return;
  try {
    const res = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host: new URL(siteUrl).host,
        key: INDEXNOW_KEY,
        keyLocation: `${siteUrl}/${INDEXNOW_KEY}.txt`,
        urlList: recent.map((e) => e.url),
      }),
      signal: AbortSignal.timeout(3000),
    });
    // Mark submitted only after acceptance, so a failed request is
    // retried on the next regeneration instead of blocked for a day.
    if (res.ok) recent.forEach((e) => submitted.set(e.url, now));
  } catch {
    // Best effort only.
  }
}
