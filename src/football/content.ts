// Resilient data-access layer for the football module — every page imports
// from here, never from a provider adapter directly. Mirrors the existing
// blog's src/lib/content.ts pattern: thin, typed wrappers that never throw,
// so a provider hiccup degrades a page to an empty state instead of a 500.

import type { Match, MatchSummary, StandingRow, CompetitionRef, TeamRef } from "./types";
import { getFootballProvider } from "./providers";
import { parseMatchSlug, toApiDate } from "./slug";
import { isFootballConfigured } from "./config";
import { selectIndexableMatches, parseValidDateSlug, INDEX_PAST_DAYS, INDEX_FUTURE_DAYS } from "./indexation";
import { FootballProviderUnavailableError } from "./errors";

function daysFromNow(days: number): Date {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

// Transient provider failure must never be cached as "no matches" or
// "not found": at runtime it propagates, so ISR serves the last good
// page or a retryable 500. During the production build it degrades to
// the empty state instead, so a provider hiccup cannot fail a deploy;
// the first runtime revalidation then fills the page in.
function rethrowTransient(err: unknown): void {
  if (
    err instanceof FootballProviderUnavailableError &&
    process.env.NEXT_PHASE !== "phase-production-build"
  ) {
    throw err;
  }
}

// The shared indexation window (today-3d .. today+10d). Sitemap, today,
// live, upcoming, date, team, competition and match pages all read from
// this one cached provider fetch set (two chunked requests), instead of
// each page shape burning its own quota against the free tier's
// 10 requests/minute. That quota exhaustion, cached as empty/404, is
// what emptied the Today page and 404'd sitemap match pages on
// 2026-12-14 despite matches existing.
async function getWindowMatches(): Promise<MatchSummary[]> {
  const from = toApiDate(daysFromNow(-INDEX_PAST_DAYS));
  const to = toApiDate(daysFromNow(INDEX_FUTURE_DAYS));
  return getFootballProvider().getMatchesInRange(from, to);
}

export async function getTodayMatches(): Promise<MatchSummary[]> {
  if (!isFootballConfigured()) return [];
  try {
    const today = toApiDate(new Date());
    const matches = await getWindowMatches();
    return matches.filter((m) => m.kickoff.slice(0, 10) === today);
  } catch (err) {
    rethrowTransient(err);
    console.error("[football] getTodayMatches failed:", err);
    return [];
  }
}

export async function getMatchesForDateSlug(dateSlug: string): Promise<MatchSummary[]> {
  if (!isFootballConfigured()) return [];
  const dateStr = parseValidDateSlug(dateSlug);
  if (!dateStr) return [];
  // Bound provider-backed dates so arbitrary date URLs cannot burn quota.
  const minDate = toApiDate(daysFromNow(-30));
  const maxDate = toApiDate(daysFromNow(30));
  if (dateStr < minDate || dateStr > maxDate) return [];
  try {
    const from = toApiDate(daysFromNow(-INDEX_PAST_DAYS));
    const to = toApiDate(daysFromNow(INDEX_FUTURE_DAYS));
    if (dateStr >= from && dateStr <= to) {
      const matches = await getWindowMatches();
      return matches.filter((m) => m.kickoff.slice(0, 10) === dateStr);
    }
    return await getFootballProvider().getMatchesInRange(dateStr, dateStr);
  } catch (err) {
    rethrowTransient(err);
    console.error(`[football] getMatchesForDateSlug("${dateSlug}") failed:`, err);
    return [];
  }
}

export async function getUpcomingMatches(days = 7): Promise<MatchSummary[]> {
  if (!isFootballConfigured()) return [];
  try {
    const from = toApiDate(new Date());
    const to = toApiDate(daysFromNow(days));
    const matches = await getWindowMatches();
    const now = Date.now();
    return matches.filter((m) => {
      const day = m.kickoff.slice(0, 10);
      return day >= from && day <= to && new Date(m.kickoff).getTime() > now && m.status === "scheduled";
    });
  } catch (err) {
    rethrowTransient(err);
    console.error("[football] getUpcomingMatches failed:", err);
    return [];
  }
}

export async function getLiveMatches(): Promise<MatchSummary[]> {
  if (!isFootballConfigured()) return [];
  try {
    const matches = await getWindowMatches();
    return matches.filter((m) => m.status === "live" || m.status === "paused");
  } catch (err) {
    rethrowTransient(err);
    console.error("[football] getLiveMatches failed:", err);
    return [];
  }
}

export async function getMatchBySlug(slug: string): Promise<Match | null> {
  if (!isFootballConfigured()) return null;
  const parts = parseMatchSlug(slug);
  if (!parts) return null;
  try {
    return await getFootballProvider().getMatchBySlugParts(parts);
  } catch (err) {
    // Transient provider failure is NOT a missing match. Rethrow so the
    // page returns a retryable 500 (or serves its last good cached copy)
    // instead of caching a 404 for a sitemap-listed URL.
    rethrowTransient(err);
    console.error(`[football] getMatchBySlug("${slug}") failed:`, err);
    return null;
  }
}

export async function getStandingsForCompetition(
  competitionSlug: string
): Promise<{ competition: CompetitionRef; rows: StandingRow[] } | null> {
  if (!isFootballConfigured()) return null;
  try {
    return await getFootballProvider().getStandings(competitionSlug);
  } catch (err) {
    console.error(`[football] getStandingsForCompetition("${competitionSlug}") failed:`, err);
    return null;
  }
}

export async function getTeamPage(
  teamSlug: string
): Promise<{ team: TeamRef; upcoming: MatchSummary[]; recent: MatchSummary[] } | null> {
  if (!isFootballConfigured()) return null;
  try {
    const matches = await getWindowMatches();
    const belongs = (m: MatchSummary) => m.homeTeam.slug === teamSlug || m.awayTeam.slug === teamSlug;
    const teamMatch = matches.find(belongs);
    if (!teamMatch) return null;
    const team = teamMatch.homeTeam.slug === teamSlug ? teamMatch.homeTeam : teamMatch.awayTeam;
    const now = Date.now();
    const mine = matches.filter(belongs);
    return {
      team,
      recent: mine.filter((m) => new Date(m.kickoff).getTime() < now).slice(-12).reverse(),
      upcoming: mine.filter((m) => new Date(m.kickoff).getTime() >= now).slice(0, 12),
    };
  } catch (err) {
    rethrowTransient(err);
    console.error(`[football] getTeamPage("${teamSlug}") failed:`, err);
    return null;
  }
}

export async function getCompetitionPage(
  competitionSlug: string
): Promise<{ competition: CompetitionRef; matches: MatchSummary[] } | null> {
  if (!isFootballConfigured()) return null;
  try {
    const matches = await getWindowMatches();
    const mine = matches.filter((m) => m.competition.slug === competitionSlug);
    if (mine.length === 0) return null;
    const now = Date.now();
    const horizon = now + 21 * 24 * 60 * 60 * 1000;
    return {
      competition: mine[0].competition,
      matches: mine
        .filter((m) => {
          const kickoff = new Date(m.kickoff).getTime();
          return kickoff >= now - 24 * 60 * 60 * 1000 && kickoff <= horizon;
        })
        .sort((a, b) => a.kickoff.localeCompare(b.kickoff))
        .slice(0, 24),
    };
  } catch (err) {
    rethrowTransient(err);
    console.error(`[football] getCompetitionPage("${competitionSlug}") failed:`, err);
    return null;
  }
}

// Used by the main sitemap to list exactly the match pages the indexation
// policy allows: near-term major-competition or popular-team matches only.
// The watch page applies the same policy to its robots meta.
export async function getSitemapMatches(): Promise<MatchSummary[]> {
  if (!isFootballConfigured()) return [];
  try {
    let matches;
    try {
      matches = await getWindowMatches();
    } catch {
      // One delayed retry: sitemap regeneration often collides with
      // other pages refreshing against the free 10/minute quota.
      await new Promise((r) => setTimeout(r, 20000));
      matches = await getWindowMatches();
    }
    const selected = selectIndexableMatches(matches);
    // An empty indexable set at runtime means provider trouble, not a
    // football-free fortnight. Throw so ISR keeps the last good sitemap
    // instead of dropping every match URL.
    if (selected.length === 0 && process.env.NEXT_PHASE !== "phase-production-build") {
      throw new FootballProviderUnavailableError("no indexable matches in window");
    }
    return selected;
  } catch (err) {
    rethrowTransient(err);
    console.error("[football] getSitemapMatches failed:", err);
    return [];
  }
}

// Matches between two ISO dates for prediction auto-settlement. Unlike
// the page wrappers above, provider failure returns [] instead of
// throwing: settlement is an enhancement over the manual WordPress
// status, so a provider hiccup must leave predictions exactly as the
// editor left them, never flip a settled page back or 500 it.
export async function getMatchesBetween(from: string, to: string): Promise<MatchSummary[]> {
  if (!isFootballConfigured()) return [];
  try {
    return await getFootballProvider().getMatchesInRange(from, to);
  } catch (err) {
    console.error("[football] getMatchesBetween failed:", err);
    return [];
  }
}
