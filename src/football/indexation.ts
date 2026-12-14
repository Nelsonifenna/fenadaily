// Indexation policy for football match pages.
//
// The provider can describe a whole season, which would create well over a
// thousand near-identical match pages. Only near-term matches in major
// competitions, or involving widely followed teams, carry enough search
// value to index. Everything else stays reachable for readers but is
// noindex, follow, and is kept out of the sitemap. The same function gates
// both the page robots meta and the sitemap, so the two can never disagree.

import type { MatchSummary } from "./types";

// 2 past + today + 7 future = a 10-day span, which the provider accepts
// in ONE request. The previous 14-day span needed two chunked requests
// per cache miss and exhausted the free 10/minute quota across regions,
// which emptied the sitemap match list. Seven days ahead also matches
// where-to-watch search demand, which rises in the week before kickoff.
export const INDEX_PAST_DAYS = 2;
export const INDEX_FUTURE_DAYS = 7;

const MAJOR_COMPETITIONS = new Set([
  "premier-league",
  "champions-league",
  "la-liga",
  "bundesliga",
  "serie-a",
  "ligue-1",
]);

// Slug fragments for widely followed clubs. A match involving one of these
// is indexable even outside the major competitions above, for example a
// popular club in the Championship or Eredivisie.
const POPULAR_TEAM_FRAGMENTS = [
  "arsenal",
  "aston-villa",
  "atletico",
  "barcelona",
  "bayern",
  "borussia-dortmund",
  "chelsea",
  "inter",
  "internazionale",
  "juventus",
  "liverpool",
  "manchester-city",
  "manchester-united",
  "milan",
  "napoli",
  "newcastle",
  "paris-saint-germain",
  "psg",
  "real-madrid",
  "roma",
  "tottenham",
];

const DAY_MS = 24 * 60 * 60 * 1000;

export function isPopularTeamSlug(slug: string): boolean {
  // Token-boundary matching, so Queens Park Rangers does not count as
  // Rangers and a fragment cannot match inside an unrelated word.
  if (slug.startsWith("rangers-") || slug.startsWith("celtic-")) return true;
  return POPULAR_TEAM_FRAGMENTS.some(
    (fragment) =>
      slug === fragment ||
      slug.startsWith(`${fragment}-`) ||
      slug.endsWith(`-${fragment}`) ||
      slug.includes(`-${fragment}-`),
  );
}

export function isIndexableMatch(
  match: Pick<MatchSummary, "competition" | "kickoff" | "status" | "homeTeam" | "awayTeam" | "score">,
  now: Date = new Date(),
): boolean {
  if (match.status === "postponed" || match.status === "cancelled" || match.status === "unknown") {
    return false;
  }
  const kickoff = new Date(match.kickoff).getTime();
  if (Number.isNaN(kickoff)) return false;
  const start = now.getTime() - INDEX_PAST_DAYS * DAY_MS;
  const end = now.getTime() + INDEX_FUTURE_DAYS * DAY_MS;
  if (kickoff < start || kickoff > end) return false;
  // A finished match only earns indexing once it carries a real score.
  if (match.status === "finished" && (match.score.home === null || match.score.away === null)) {
    return false;
  }
  return (
    MAJOR_COMPETITIONS.has(match.competition.slug) ||
    isPopularTeamSlug(match.homeTeam.slug) ||
    isPopularTeamSlug(match.awayTeam.slug)
  );
}

export function selectIndexableMatches(matches: MatchSummary[], now: Date = new Date()): MatchSummary[] {
  const seen = new Set<string>();
  return matches
    .filter((match) => {
      if (seen.has(match.slug)) return false;
      seen.add(match.slug);
      return isIndexableMatch(match, now);
    })
    .sort((a, b) => new Date(a.kickoff).getTime() - new Date(b.kickoff).getTime());
}

const MONTHS = [
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
];

// Parse a date slug only if it is a real calendar date in canonical
// form (no zero-padded day). Returns ISO date string or null.
export function parseValidDateSlug(dateSlug: string): string | null {
  const parsed = dateSlug.match(/^([a-z]+)-(\d{1,2})-(\d{4})$/);
  if (!parsed) return null;
  const month = MONTHS.indexOf(parsed[1]);
  if (month === -1) return null;
  const day = Number(parsed[2]);
  if (String(day) !== parsed[2]) return null; // canonical: no leading zero
  const year = Number(parsed[3]);
  const date = new Date(Date.UTC(year, month, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month || date.getUTCDate() !== day) return null;
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

// Date listing pages are only useful to search engines around the day
// itself. Older or far-future date pages stay usable but noindex.
export function isIndexableDateSlug(dateSlug: string, now: Date = new Date()): boolean {
  const iso = parseValidDateSlug(dateSlug);
  if (!iso) return false;
  const date = Date.parse(`${iso}T00:00:00Z`);
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return date >= today - DAY_MS && date <= today + 7 * DAY_MS;
}
