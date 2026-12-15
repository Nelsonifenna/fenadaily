// Run an optional data source, degrading to a fallback on any failure.
// Used where one provider must never block the rest of a page or file:
// the sitemap's football section failing must not stop new articles
// being discovered, so it degrades to no match URLs for that
// regeneration and the next one retries.
export async function orFallback<T>(
  load: () => Promise<T>,
  fallback: T,
  label: string
): Promise<T> {
  try {
    return await load();
  } catch (err) {
    console.error(`[degrade] ${label} failed, using fallback`, err);
    return fallback;
  }
}
