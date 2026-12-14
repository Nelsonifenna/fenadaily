// Transient provider failure (rate limit, 5xx, network). Distinct from
// "provider answered and the match does not exist": callers must never
// turn this into a 404, because ISR would cache that 404 and Google
// would treat a sitemap-listed match page as gone. Throwing instead
// yields a retryable 500 (or the last good cached page).
export class FootballProviderUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FootballProviderUnavailableError";
  }
}
