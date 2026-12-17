// Server-side data access for FenaDaily Predictions. Reads the read-only
// REST endpoint registered by the WordPress plugin in
// wordpress/fenadaily-predictions/. Like src/lib/wordpress.ts, every
// function here degrades to an empty result instead of throwing, so a CMS
// outage (or the plugin not being installed yet) renders an empty state
// rather than a 500.

import { cache } from "react";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import {
  WP_API,
  wpFetch,
  decodeWpText,
  normalizeMediaUrl,
  normalizeContentHtml,
  sanitizeContentHtml,
} from "@/lib/wordpress";
import { getMatchesBetween, getMatchesForDateSlug } from "@/football/content";
import { applyAutoSettlement, sameTeam } from "./settle";
import { formatDateSlug } from "@/football/slug";
import { isFootballConfigured } from "@/football/config";
import type {
  AccaKind,
  DeclaredCodeStatus,
  Outcome,
  Prediction,
  PredictionType,
  Selection,
  StatusLogEntry,
} from "./types";

export const PREDICTIONS_REVALIDATE = 600; // 10 min fallback; the WP webhook refreshes instantly
export const PREDICTIONS_TAG = "predictions";

const ENDPOINT = `${WP_API}/predictions`;
const LIST_FIELDS = "id,slug,date_gmt,modified_gmt,title,excerpt,fd,_links,_embedded";
const MAX_PAGES = 20; // 2,000 predictions — far beyond any realistic archive

// ── Raw shapes ───────────────────────────────────────────────────────────────

type RawSelection = Partial<Record<"home" | "away" | "competition" | "kickoff" | "market" | "pick" | "odds" | "result" | "status", unknown>>;

type RawFd = {
  type?: unknown;
  acca_kind?: unknown;
  status?: unknown;
  featured?: unknown;
  selections?: unknown;
  total_odds?: unknown;
  stake?: unknown;
  confidence?: unknown;
  risk_note?: unknown;
  result_note?: unknown;
  settled_at?: unknown;
  status_log?: unknown;
  booking?: Partial<Record<"code" | "bookmaker" | "bookmaker_url" | "status" | "expires", unknown>>;
};

type RawPrediction = {
  id: number;
  slug: string;
  date_gmt: string;
  modified_gmt: string;
  title?: { rendered?: string };
  excerpt?: { rendered?: string };
  content?: { rendered?: string };
  fd?: RawFd;
  _embedded?: { "wp:featuredmedia"?: Array<{ source_url?: string; alt_text?: string }> };
};

// ── Mapping (defensive: the REST payload is external input) ─────────────────

const TYPES: PredictionType[] = ["single", "accumulator", "goals", "btts", "over-under", "analysis"];
const ACCA_KINDS: AccaKind[] = ["daily", "weekend", "high-odds", "short"];
const OUTCOMES: Outcome[] = ["pending", "won", "lost", "void", "postponed"];

function str(v: unknown, max = 400): string {
  return typeof v === "string" ? decodeWpText(v).slice(0, max) : "";
}

function oneOf<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return typeof v === "string" && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
}

function num(v: unknown, min: number, max: number): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

function isoOrNull(v: unknown): string | null {
  if (typeof v !== "string" || !v) return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

/** WordPress *_gmt fields have no zone designator. */
function gmtToIso(v: string): string {
  const t = Date.parse(v.endsWith("Z") ? v : `${v}Z`);
  return Number.isFinite(t) ? new Date(t).toISOString() : new Date(0).toISOString();
}

function safeHttpUrl(v: unknown): string {
  if (typeof v !== "string" || !v) return "";
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : "";
  } catch {
    return "";
  }
}

function mapSelection(raw: RawSelection): Selection {
  return {
    home: str(raw.home, 80),
    away: str(raw.away, 80),
    competition: str(raw.competition, 80),
    kickoff: isoOrNull(raw.kickoff),
    market: str(raw.market, 80),
    pick: str(raw.pick, 120),
    odds: num(raw.odds, 1.01, 100000),
    result: str(raw.result, 20),
    status: oneOf(raw.status, OUTCOMES, "pending"),
  };
}

function mapPrediction(raw: RawPrediction): Prediction {
  const fd: RawFd = raw.fd ?? {};
  const selections = Array.isArray(fd.selections)
    ? (fd.selections as RawSelection[]).filter((s) => s && typeof s === "object").slice(0, 40).map(mapSelection)
    : [];
  const b = fd.booking ?? {};
  const code = typeof b.code === "string" ? b.code.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40) : "";
  const declaredCode = oneOf(b.status, ["active", "expired", "unavailable", ""] as const, "");
  const expires = typeof b.expires === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.expires) ? b.expires : null;
  const media = raw._embedded?.["wp:featuredmedia"]?.[0];
  const title = str(raw.title?.rendered, 200) || "Football prediction";
  const statusLog: StatusLogEntry[] = Array.isArray(fd.status_log)
    ? (fd.status_log as Array<Record<string, unknown>>)
        .map((e) => ({ from: oneOf(e?.from, OUTCOMES, "pending"), to: oneOf(e?.to, OUTCOMES, "pending"), at: isoOrNull(e?.at) ?? "" }))
        .filter((e) => e.at)
    : [];

  return {
    id: raw.id,
    slug: raw.slug,
    title,
    excerpt: str(raw.excerpt?.rendered, 400),
    content: raw.content?.rendered ? sanitizeContentHtml(normalizeContentHtml(raw.content.rendered)) : "",
    type: oneOf(fd.type, TYPES, "accumulator"),
    accaKind: oneOf(fd.acca_kind, [...ACCA_KINDS, ""] as const, "") || null,
    declaredStatus: oneOf(fd.status, OUTCOMES, "pending"),
    featured: fd.featured === true,
    datePublished: gmtToIso(raw.date_gmt),
    dateModified: gmtToIso(raw.modified_gmt || raw.date_gmt),
    image: media?.source_url ? normalizeMediaUrl(media.source_url) : "",
    imageAlt: str(media?.alt_text, 200),
    selections,
    declaredTotalOdds: num(fd.total_odds, 1.01, 100000),
    stake: num(fd.stake, 0.0001, 1000),
    confidence: num(fd.confidence, 1, 5),
    riskNote: str(fd.risk_note, 400),
    resultNote: str(fd.result_note, 400),
    settledAt: isoOrNull(fd.settled_at),
    statusLog,
    booking: code
      ? {
          code,
          bookmaker: str(b.bookmaker, 60),
          bookmakerUrl: safeHttpUrl(b.bookmaker_url),
          declaredStatus: (declaredCode || null) as DeclaredCodeStatus,
          expires,
        }
      : null,
  };
}

function isRawPrediction(v: unknown): v is RawPrediction {
  const r = v as RawPrediction;
  return (
    Boolean(r) &&
    typeof r.id === "number" &&
    typeof r.slug === "string" &&
    r.slug.length > 0 &&
    typeof r.date_gmt === "string" &&
    // The plugin withholds `fd` (returns null) for anything that isn't a
    // plain public prediction, e.g. password-protected ones.
    typeof r.fd === "object" &&
    r.fd !== null
  );
}

// ── Fetching ─────────────────────────────────────────────────────────────────

const FETCH_OPTS: RequestInit = { next: { revalidate: PREDICTIONS_REVALIDATE, tags: [PREDICTIONS_TAG] } };

/**
 * Thrown when the CMS can't be reached or returns an error. Prediction pages
 * let it propagate on purpose: during ISR regeneration Next.js then keeps
 * serving the last good version of the page, instead of caching an empty,
 * noindexed hub or a 404 for a prediction that people are sharing.
 */
export class PredictionsUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PredictionsUnavailableError";
  }
}

type ListResult = { items: Prediction[]; ok: boolean };

const fetchList = cache(async (fresh = false): Promise<ListResult> => {
  const opts: RequestInit = fresh ? { cache: "no-store" } : FETCH_OPTS;
  const base = `${ENDPOINT}?per_page=100&orderby=date&order=desc&_embed=wp:featuredmedia&_fields=${LIST_FIELDS}`;
  try {
    const first = await wpFetch(`${base}&page=1`, opts);
    if (first.status === 404) {
      // Plugin not installed/activated yet — an expected state, not an error.
      return { items: [], ok: true };
    }
    if (!first.ok) {
      console.error(`[predictions] list failed — ${first.status} ${first.statusText}`);
      return { items: [], ok: false };
    }
    const items: unknown[] = [];
    const page1 = await first.json();
    if (Array.isArray(page1)) items.push(...page1);

    const totalPages = Math.min(Number(first.headers.get("X-WP-TotalPages")) || 1, MAX_PAGES);
    if (totalPages > 1) {
      const rest = await Promise.all(
        Array.from({ length: totalPages - 1 }, (_, i) => wpFetch(`${base}&page=${i + 2}`, opts))
      );
      for (const res of rest) {
        // A missing page would silently drop predictions from the results
        // history and skew the track record — treat it as a failed fetch.
        if (!res.ok) {
          console.error(`[predictions] list page failed — ${res.status} ${res.statusText}`);
          return { items: [], ok: false };
        }
        const page = await res.json();
        if (Array.isArray(page)) items.push(...page);
      }
    }
    return { items: items.filter(isRawPrediction).map(mapPrediction), ok: true };
  } catch (err) {
    console.error("[predictions] list fetch error:", err);
    return { items: [], ok: false };
  }
});

/**
 * Every published prediction, newest first (without analysis HTML).
 * Lenient: returns [] when the CMS is unavailable. For secondary surfaces
 * (homepage/football strips, related predictions, sitemap) that must never
 * fail because of predictions.
 */
/**
 * Auto-settle pending selections from provider results (see settle.ts).
 * Only predictions with a pending selection kicked off in the last 45
 * days (or live now) trigger a provider fetch, one cached range request
 * set shared with the football pages. Provider failure leaves the
 * manual WordPress status untouched.
 */
async function autoSettle(predictions: Prediction[]): Promise<Prediction[]> {
  if (!isFootballConfigured()) return predictions;
  const now = Date.now();
  const horizon = now + 3 * 60 * 60 * 1000; // live matches kicked off recently
  const floor = now - 45 * 24 * 60 * 60 * 1000;
  const kickoffs = predictions
    .flatMap((p) => p.selections)
    .filter((s) => s.status === "pending" && s.kickoff)
    .map((s) => new Date(s.kickoff as string).getTime())
    .filter((t) => Number.isFinite(t) && t >= floor && t <= horizon);
  if (kickoffs.length === 0) return predictions;
  const from = new Date(Math.min(...kickoffs)).toISOString().slice(0, 10);
  const to = new Date(Math.min(Math.max(...kickoffs), now)).toISOString().slice(0, 10);
  const matches = await getMatchesBetween(from, to);
  return applyAutoSettlement(predictions, matches);
}

export async function getAllPredictions(options: { fresh?: boolean; settle?: boolean; strict?: boolean } = {}): Promise<Prediction[]> {
  const result = await fetchList(options.fresh ?? false);
  // Strict callers (the predictions sitemap) must fail on a CMS outage
  // instead of returning an empty list: an empty 200 sitemap would be
  // cached by the CDN and hide every prediction, while an error lets
  // stale-if-error keep serving the last good copy.
  if (options.strict && !result.ok && process.env.NEXT_PHASE !== PHASE_PRODUCTION_BUILD) {
    throw new PredictionsUnavailableError("Predictions list unavailable");
  }
  const items = result.items;
  // Sitemaps need slugs and modified dates only, so they skip settlement
  // and never touch the football provider.
  return options.settle === false ? items : autoSettle(items);
}

/**
 * Same list, but throws PredictionsUnavailableError when the CMS is
 * unavailable. For the Predictions pages themselves — see the error class.
 */
export async function getAllPredictionsStrict(): Promise<Prediction[]> {
  const r = await fetchList();
  // Never fail `next build` (and so a deploy) because the CMS blipped: the
  // pre-rendered page is replaced by ISR/the publish webhook shortly after.
  if (!r.ok && process.env.NEXT_PHASE !== PHASE_PRODUCTION_BUILD) {
    throw new PredictionsUnavailableError("Predictions list unavailable");
  }
  return autoSettle(r.items);
}

/**
 * One published prediction. Returns null only when WordPress says it doesn't
 * exist (so the page 404s); throws on CMS/network errors (so ISR keeps the
 * last good page rather than caching a 404).
 */
export const getPredictionBySlug = cache(async (slug: string): Promise<Prediction | null> => {
  const url = `${ENDPOINT}?slug=${encodeURIComponent(slug)}&_embed=wp:featuredmedia`;
  let res: Response;
  try {
    res = await wpFetch(url, FETCH_OPTS);
  } catch (err) {
    console.error(`[predictions] getPredictionBySlug("${slug}") fetch error:`, err);
    throw new PredictionsUnavailableError(`Prediction "${slug}" unavailable`);
  }
  if (res.status === 404) return null; // plugin not active → nothing exists
  if (!res.ok) {
    console.error(`[predictions] getPredictionBySlug("${slug}") — ${res.status}`);
    throw new PredictionsUnavailableError(`Prediction "${slug}" unavailable (${res.status})`);
  }
  const data = await res.json().catch(() => null);
  if (!Array.isArray(data) || !isRawPrediction(data[0])) return null;
  return (await autoSettle([mapPrediction(data[0])]))[0];
});

/**
 * For each selection, the /football/watch/<slug> page if — and only if —
 * the configured football provider actually has that fixture. One cached
 * provider request per distinct match date (capped), never a guessed URL.
 */
export async function getFootballMatchLinks(selections: Selection[]): Promise<(string | null)[]> {
  if (!isFootballConfigured()) return selections.map(() => null);
  const dates = [...new Set(selections.filter((s) => s.kickoff && s.home && s.away).map((s) => formatDateSlug(s.kickoff as string)))].slice(0, 3);
  if (dates.length === 0) return selections.map(() => null);

  const byDate = new Map<string, { slug: string; home: string; away: string }[]>();
  await Promise.all(
    dates.map(async (d) => {
      try {
        const matches = await getMatchesForDateSlug(d);
        byDate.set(d, matches.map((m) => ({ slug: m.slug, home: m.homeTeam.name, away: m.awayTeam.name })));
      } catch {
        byDate.set(d, []); // links are optional; never 500 the prediction page
      }
    })
  );

  return selections.map((s) => {
    if (!s.kickoff || !s.home || !s.away) return null;
    const date = formatDateSlug(s.kickoff);
    const found = (byDate.get(date) ?? []).find(
      (m) => sameTeam(s.home as string, m.home) && sameTeam(s.away as string, m.away)
    );
    return found ? `/football/watch/${found.slug}` : null;
  });
}
