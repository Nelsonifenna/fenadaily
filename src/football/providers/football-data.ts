// Adapter for football-data.org (v4). Default provider — generous free tier,
// stable well-documented schema. Auth via `X-Auth-Token` header.
// Docs: https://docs.football-data.org/

import { unstable_cache } from "next/cache";
import type {
  FootballProvider, Match, MatchSummary, TeamRef, CompetitionRef, Score,
  MatchStatus, StandingRow, SlugParts,
} from "../types";
import { FOOTBALL_API_BASE_URL, FOOTBALL_API_KEY, WATCH_LIVE_DEFAULT_URL, REVALIDATE_FIXTURES, REVALIDATE_STANDINGS } from "../config";
import { slugifyName, buildMatchSlug } from "../slug";
import { chunkInclusiveRange, isKickoffInRange, resolutionRangeForDate } from "../date-range";
import { INDEX_PAST_DAYS, INDEX_FUTURE_DAYS } from "../indexation";
import { FootballProviderUnavailableError } from "../errors";
import { getCompetitionByProviderId, getCompetitionBySlug } from "../competitions";

type FDTeam = { id: number; name: string; shortName?: string; tla?: string; crest?: string };
type FDCompetition = { id: number; name: string; code?: string; emblem?: string; area?: { name?: string } };
type FDScore = { regularTime?: { home: number | null; away: number | null }; fullTime?: { home: number | null; away: number | null }; halfTime?: { home: number | null; away: number | null } };
type FDReferee = { name?: string };
type FDMatch = {
  id: number;
  utcDate: string;
  status: string;
  matchday?: number;
  competition: FDCompetition;
  season?: { id: number };
  homeTeam: FDTeam;
  awayTeam: FDTeam;
  score: FDScore;
  referees?: FDReferee[];
  venue?: string;
};

// football-data.org's free tier caps requests at 10/minute and reports
// remaining quota on every response via `X-Requests-Available-Minute` and
// the seconds-until-reset via `X-RequestCounter-Reset` (see the Quickstart
// Guide: https://docs.football-data.org/general/v4/quickstart.html). We
// remember the last values we saw and, once they say quota is exhausted for
// the current window, skip firing further requests entirely until it
// resets — rather than sending calls we already know the API will reject.
let rateLimitState: { remaining: number | null; resetAt: number } = { remaining: null, resetAt: 0 };

function recordRateLimit(res: Response): void {
  const remainingHeader = res.headers.get("X-Requests-Available-Minute");
  if (remainingHeader === null) return;
  const remaining = Number(remainingHeader);
  if (Number.isNaN(remaining)) return;

  const resetHeader = res.headers.get("X-RequestCounter-Reset");
  const resetInSeconds = resetHeader !== null && !Number.isNaN(Number(resetHeader)) ? Number(resetHeader) : 60;

  rateLimitState = { remaining, resetAt: Date.now() + resetInSeconds * 1000 };
}

function isRateLimited(): boolean {
  if (rateLimitState.remaining === null) return false;
  if (Date.now() >= rateLimitState.resetAt) return false; // window has rolled over since we last checked
  return rateLimitState.remaining <= 0;
}

// One raw provider request. Failures THROW FootballProviderUnavailableError
// instead of returning null: a rate-limit or 5xx must never be mistaken
// for "no such match", which the page layer would cache as a 404.
async function fdFetchRaw<T>(path: string): Promise<T> {
  if (!FOOTBALL_API_KEY) throw new FootballProviderUnavailableError("football provider not configured");

  if (isRateLimited()) {
    const retryInSeconds = Math.ceil((rateLimitState.resetAt - Date.now()) / 1000);
    throw new FootballProviderUnavailableError(
      `football-data quota exhausted for this minute (resets in ~${retryInSeconds}s), skipping ${path}`,
    );
  }

  const url = `${FOOTBALL_API_BASE_URL}${path}`;
  let res: Response;
  try {
    res = await fetch(url, {
      headers: { "X-Auth-Token": FOOTBALL_API_KEY },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
  } catch (err) {
    throw new FootballProviderUnavailableError(`football-data fetch error for ${path}: ${String(err)}`);
  }

  recordRateLimit(res);

  if (!res.ok) {
    throw new FootballProviderUnavailableError(`football-data ${path} failed: ${res.status} ${res.statusText}`);
  }
  try {
    return (await res.json()) as T;
  } catch {
    throw new FootballProviderUnavailableError(`football-data ${path} returned invalid JSON`);
  }
}

// Cached wrapper: unstable_cache stores only successful results, so a
// transient 429/5xx is never cached and the next request retries the
// provider instead of replaying a failure for the whole cache window.
// Successful fixture/standings responses are shared across every page
// that needs them, which is what keeps a sitemap crawl inside the free
// tier's 10 requests/minute.
async function fdFetch<T>(path: string, revalidateSeconds: number): Promise<T> {
  const cached = unstable_cache(
    async () => fdFetchRaw<T>(path),
    ["football-data", path],
    { revalidate: revalidateSeconds },
  );
  return cached();
}

function mapStatus(status: string): MatchStatus {
  switch (status) {
    case "SCHEDULED":
    case "TIMED":       return "scheduled";
    case "LIVE":
    case "IN_PLAY":
    case "EXTRA_TIME":
    case "PENALTY_SHOOTOUT": return "live";
    case "PAUSED":       return "paused";
    case "FINISHED":
    case "AWARDED":      return "finished";
    case "POSTPONED":    return "postponed";
    case "SUSPENDED":
    case "CANCELLED":    return "cancelled";
    default:             return "unknown";
  }
}

function toTeamRef(t: FDTeam): TeamRef {
  return { id: String(t.id), name: t.name, shortName: t.shortName ?? t.tla, slug: slugifyName(t.name), crestUrl: t.crest };
}

function toCompetitionRef(c: FDCompetition): CompetitionRef {
  const known = getCompetitionByProviderId("football-data", c.code ?? String(c.id));
  return {
    id: String(c.id),
    name: c.name,
    slug: known?.slug ?? slugifyName(c.name),
    country: c.area?.name,
    emblemUrl: c.emblem,
  };
}

function toScore(s: FDScore): Score {
  return {
    home: s.regularTime?.home ?? s.fullTime?.home ?? null,
    away: s.regularTime?.away ?? s.fullTime?.away ?? null,
    halfTimeHome: s.halfTime?.home ?? null,
    halfTimeAway: s.halfTime?.away ?? null,
  };
}

function toMatchSummary(m: FDMatch): MatchSummary {
  return {
    id: String(m.id),
    slug: buildMatchSlug(m.homeTeam.name, m.awayTeam.name, m.utcDate),
    competition: toCompetitionRef(m.competition),
    kickoff: m.utcDate,
    status: mapStatus(m.status),
    homeTeam: toTeamRef(m.homeTeam),
    awayTeam: toTeamRef(m.awayTeam),
    score: toScore(m.score),
    venue: m.venue ? { name: m.venue } : undefined,
  };
}

async function getMatchesInRange(from: string, to: string): Promise<MatchSummary[]> {
  // dateTo is exclusive and wide ranges are rejected on the free tier,
  // so fetch short inclusive chunks (see ../date-range) and merge. Chunks
  // run in parallel but are few, and every response is fetch-cached.
  const chunks = chunkInclusiveRange(from, to);
  // Sequential, not parallel: the free tier allows 10 requests a minute,
  // and a burst of chunk requests plus page enrichment exhausts it.
  const results: Array<{ matches: FDMatch[] }> = [];
  for (const chunk of chunks) {
    results.push(
      await fdFetch<{ matches: FDMatch[] }>(
        `/matches?dateFrom=${chunk.from}&dateTo=${chunk.toExclusive}`,
        REVALIDATE_FIXTURES,
      ),
    );
  }
  const seen = new Set<number>();
  const matches: MatchSummary[] = [];
  for (const data of results) {
    if (!Array.isArray(data.matches)) throw new FootballProviderUnavailableError("football-data matches response malformed");
    for (const m of data.matches) {
      if (seen.has(m.id) || !isKickoffInRange(m.utcDate, from, to)) continue;
      seen.add(m.id);
      matches.push(toMatchSummary(m));
    }
  }
  return matches.sort((a, b) => a.kickoff.localeCompare(b.kickoff));
}

async function getLiveMatches(): Promise<MatchSummary[]> {
  const today = new Date().toISOString().slice(0, 10);
  const matches = await getMatchesInRange(today, today);
  return matches.filter((m) => m.status === "live" || m.status === "paused");
}

async function getMatchBySlugParts(parts: SlugParts): Promise<Match | null> {
  // football-data has no direct "find by slug" endpoint, so we resolve the
  // calendar date from the slug and scan that window's matches for the
  // pairing. Inside the indexation window the fetch is exactly the
  // sitemap's cached window (see resolutionRangeForDate), so resolving a
  // sitemap-listed match costs no extra provider quota. A provider
  // failure throws (transient, retryable); null means the provider
  // answered and no such match exists, which is a genuine 404.
  const dateMatch = parts.dateSlug.match(/^([a-z]+)-(\d{1,2})-(\d{4})$/);
  if (!dateMatch) return null;
  const monthIndex = ["january","february","march","april","may","june","july","august","september","october","november","december"].indexOf(dateMatch[1]);
  if (monthIndex === -1) return null;
  const day = Number(dateMatch[2]);
  const year = Number(dateMatch[3]);
  const dateStr = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  const todayStr = new Date().toISOString().slice(0, 10);
  const range = resolutionRangeForDate(dateStr, todayStr, INDEX_PAST_DAYS, INDEX_FUTURE_DAYS);
  const windowMatches = await getMatchesInRange(range.from, range.to);
  const candidate = windowMatches.find(
    (m) => m.homeTeam.slug === parts.homeSlug && m.awayTeam.slug === parts.awaySlug && m.kickoff.slice(0, 10) === dateStr
  );
  if (!candidate) return null;

  const match: Match = {
    ...candidate,
    watchLiveUrl: WATCH_LIVE_DEFAULT_URL || `/football/competition/${candidate.competition.slug}`,
  };

  // Standings are the only enrichment: one shared, hour-cached request
  // per competition. Per-match detail/head-to-head/team-form calls were
  // removed on 2026-12-14: five unique provider calls per page against
  // a 10/minute free limit meant crawling the sitemap exhausted quota,
  // later pages failed lookup, and those failures were cached as 404s
  // for sitemap-listed URLs. Enrichment failure degrades the page, it
  // never blocks it.
  try {
    const standings = await fdFetch<{ standings: { type: string; table: Array<{ position: number; team: FDTeam; playedGames: number; won: number; draw: number; lost: number; goalsFor: number; goalsAgainst: number; goalDifference: number; points: number }> }[] }>(
      `/competitions/${candidate.competition.id}/standings`,
      REVALIDATE_STANDINGS,
    );
    if (standings.standings?.length) {
      const table = standings.standings.find((s) => s.type === "TOTAL")?.table ?? standings.standings[0]?.table ?? [];
      match.standings = table.map((row): StandingRow => ({
        position: row.position,
        team: toTeamRef(row.team),
        played: row.playedGames,
        won: row.won,
        draw: row.draw,
        lost: row.lost,
        goalsFor: row.goalsFor,
        goalsAgainst: row.goalsAgainst,
        goalDifference: row.goalDifference,
        points: row.points,
      }));
    }
  } catch (err) {
    console.warn(`[football-data] standings enrichment skipped for match ${candidate.id}:`, err);
  }

  return match;
}

async function getStandings(competitionSlug: string) {
  const comp = getCompetitionBySlug(competitionSlug);
  if (!comp) return null;
  const data = await fdFetch<{ competition: FDCompetition; standings: { type: string; table: Array<{ position: number; team: FDTeam; playedGames: number; won: number; draw: number; lost: number; goalsFor: number; goalsAgainst: number; goalDifference: number; points: number }> }[] }>(
    `/competitions/${comp.ids["football-data"]}/standings`,
    REVALIDATE_STANDINGS
  );
  if (!Array.isArray(data.standings)) throw new FootballProviderUnavailableError("football-data standings response malformed");
  const table = data.standings.find((s) => s.type === "TOTAL")?.table ?? data.standings[0]?.table ?? [];
  return {
    competition: toCompetitionRef(data.competition),
    rows: table.map((row): StandingRow => ({
      position: row.position,
      team: toTeamRef(row.team),
      played: row.playedGames,
      won: row.won,
      draw: row.draw,
      lost: row.lost,
      goalsFor: row.goalsFor,
      goalsAgainst: row.goalsAgainst,
      goalDifference: row.goalDifference,
      points: row.points,
    })),
  };
}

async function getTeamMatches(teamSlug: string) {
  // football-data has no "find team by name" search endpoint on the free
  // tier, so team pages resolve the team from fixtures/results in a
  // near-term window. Ranges go through getMatchesInRange so the provider
  // date cap and exclusive end date are handled in one place.
  const today = new Date();
  const past = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
  const future = new Date(today.getTime() + 14 * 24 * 60 * 60 * 1000);
  const recent = await getMatchesInRange(past.toISOString().slice(0, 10), today.toISOString().slice(0, 10));
  const upcoming = await getMatchesInRange(today.toISOString().slice(0, 10), future.toISOString().slice(0, 10));

  const belongsToTeam = (m: MatchSummary) => m.homeTeam.slug === teamSlug || m.awayTeam.slug === teamSlug;
  const teamMatch = [...recent, ...upcoming].find(belongsToTeam);
  if (!teamMatch) return null;
  const team = teamMatch.homeTeam.slug === teamSlug ? teamMatch.homeTeam : teamMatch.awayTeam;

  return {
    team,
    recent: recent.filter(belongsToTeam),
    upcoming: upcoming.filter(belongsToTeam),
  };
}

async function getCompetitionMatches(competitionSlug: string) {
  const comp = getCompetitionBySlug(competitionSlug);
  if (!comp) return null;
  const data = await fdFetch<{ competition: FDCompetition; matches: FDMatch[] }>(
    `/competitions/${comp.ids["football-data"]}/matches?status=SCHEDULED`,
    REVALIDATE_FIXTURES
  );
  const now = Date.now();
  const horizon = now + 21 * 24 * 60 * 60 * 1000;
  return {
    competition: toCompetitionRef(data.competition),
    matches: (Array.isArray(data.matches) ? data.matches : [])
      .map(toMatchSummary)
      .filter((m) => {
        const kickoff = new Date(m.kickoff).getTime();
        return kickoff >= now - 24 * 60 * 60 * 1000 && kickoff <= horizon;
      })
      .sort((a, b) => a.kickoff.localeCompare(b.kickoff))
      .slice(0, 24),
  };
}

export const footballDataProvider: FootballProvider = {
  id: "football-data",
  getMatchesInRange,
  getLiveMatches,
  getMatchBySlugParts,
  getStandings,
  getTeamMatches,
  getCompetitionMatches,
};
