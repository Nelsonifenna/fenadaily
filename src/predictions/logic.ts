// Pure, dependency-free prediction logic: status derivation, odds,
// booking-code state, statistics, SEO text and share links. Kept free of
// Next.js / "@/..." imports (type-only imports are erased) so it can be unit
// tested directly with `node --test` — see src/predictions/logic.test.ts.

import type {
  Outcome,
  Prediction,
  PredictionStats,
  PredictionType,
  AccaKind,
  CodeStatus,
  Selection,
  TotalOdds,
} from "./types";

/** Matchday timezone. Must match FDP_TIMEZONE in the WordPress plugin. */
export const PREDICTIONS_TZ = "Africa/Lagos";
export const PREDICTIONS_TZ_LABEL = "WAT";

/** A win rate over fewer decided predictions than this is noise, not a record. */
export const MIN_DECIDED_FOR_WIN_RATE = 10;

export const TYPE_LABELS: Record<PredictionType, string> = {
  single: "Single Pick",
  accumulator: "Accumulator",
  goals: "Goals",
  btts: "BTTS",
  "over-under": "Over/Under",
  analysis: "Match Analysis",
};

/** Section headings for "Today's predictions", in display order. */
export const TODAY_GROUPS: { type: PredictionType; heading: string }[] = [
  { type: "accumulator", heading: "Today's Accumulators" },
  { type: "single", heading: "Today's Singles" },
  { type: "goals", heading: "Goals Predictions" },
  { type: "btts", heading: "BTTS Picks" },
  { type: "over-under", heading: "Over/Under Picks" },
  { type: "analysis", heading: "Match Predictions" },
];

export const ACCA_LABELS: Record<AccaKind, string> = {
  daily: "Daily Accumulator",
  weekend: "Weekend Accumulator",
  "high-odds": "High-Odds Accumulator",
  short: "Short Accumulator",
};

export const OUTCOME_LABELS: Record<Outcome, string> = {
  pending: "Pending",
  won: "Won",
  lost: "Lost",
  void: "Void",
  postponed: "Postponed",
};

export const CODE_STATUS_LABELS: Record<CodeStatus, string> = {
  active: "Active",
  unverified: "Not verified",
  expired: "Expired",
  unavailable: "Unavailable",
  "not-provided": "Not provided",
};

export function typeLabel(p: Pick<Prediction, "type" | "accaKind">): string {
  if (p.type === "accumulator" && p.accaKind) return ACCA_LABELS[p.accaKind];
  return TYPE_LABELS[p.type];
}

// ── Status ───────────────────────────────────────────────────────────────────

/** Overall outcome derived only from the per-match results. */
export function deriveFromSelections(selections: Selection[]): Outcome {
  if (selections.length === 0) return "pending";
  if (selections.some((s) => s.status === "lost")) return "lost";
  if (selections.every((s) => s.status === "void")) return "void";
  if (selections.every((s) => s.status === "won" || s.status === "void")) return "won";
  return "pending";
}

/**
 * The status shown publicly. An explicit editor decision always wins; when
 * the editor left it as "pending", the per-match results decide — so a
 * forgotten update can't leave a lost accumulator looking open.
 */
export function effectiveStatus(p: Pick<Prediction, "declaredStatus" | "selections">): Outcome {
  if (p.declaredStatus !== "pending") return p.declaredStatus;
  return deriveFromSelections(p.selections);
}

export function isSettled(status: Outcome): boolean {
  return status === "won" || status === "lost" || status === "void";
}

// ── Odds ─────────────────────────────────────────────────────────────────────

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function product(values: number[]): number {
  return values.reduce((acc, v) => acc * v, 1);
}

/** Pre-match total odds: editor value, else product of every leg's odds. */
export function totalOdds(p: Pick<Prediction, "declaredTotalOdds" | "selections">): TotalOdds | null {
  if (p.declaredTotalOdds) return { value: p.declaredTotalOdds, source: "provided" };
  if (p.selections.length === 0) return null;
  if (!p.selections.every((s) => s.odds !== null)) return null;
  if (p.selections.length === 1) return { value: p.selections[0].odds as number, source: "provided" };
  return { value: round2(product(p.selections.map((s) => s.odds as number))), source: "calculated" };
}

/**
 * Odds the ticket actually paid at. Void legs drop out (count as 1.00), so
 * an accumulator with a void leg can only be valued when every remaining leg
 * has its own odds. Returns null when that can't be known exactly.
 */
export function settlementOdds(p: Pick<Prediction, "declaredTotalOdds" | "selections">): number | null {
  const hasVoidLeg = p.selections.some((s) => s.status === "void");
  if (!hasVoidLeg) return totalOdds(p)?.value ?? null;
  const live = p.selections.filter((s) => s.status !== "void");
  if (live.length === 0) return null;
  if (!live.every((s) => s.odds !== null)) return null;
  return round2(product(live.map((s) => s.odds as number)));
}

// ── Booking codes ────────────────────────────────────────────────────────────

/** YYYY-MM-DD for `date` in the matchday timezone. */
export function dayKey(date: Date): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: PREDICTIONS_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function codeStatus(p: Prediction, now: Date = new Date()): CodeStatus {
  const b = p.booking;
  if (!b || !b.code) return "not-provided";
  if (b.declaredStatus === "unavailable") return "unavailable";
  if (b.declaredStatus === "expired") return "expired";
  if (b.expires && b.expires < dayKey(now)) return "expired";
  // Once the prediction is settled the code can no longer be placed.
  if (isSettled(effectiveStatus(p))) return "expired";
  // Bookmakers drop matches that have started from a booking code, so once
  // the first match kicks off the code no longer loads the full ticket.
  if (firstKickoffPassed(p, now)) return "expired";
  if (b.declaredStatus === "active") return "active";
  return "unverified";
}

function firstKickoffPassed(p: Prediction, now: Date): boolean {
  const times = p.selections
    .map((s) => (s.kickoff ? new Date(s.kickoff).getTime() : NaN))
    .filter((t) => Number.isFinite(t));
  return times.length > 0 && Math.min(...times) <= now.getTime();
}

/** Whether a visitor can usefully copy the code. */
export function isCodeCopyable(status: CodeStatus): boolean {
  return status === "active" || status === "unverified";
}

// ── Dates ────────────────────────────────────────────────────────────────────

/** Earliest kickoff, falling back to the publish date. */
export function matchDate(p: Pick<Prediction, "selections" | "datePublished">): string {
  const kickoffs = p.selections
    .map((s) => s.kickoff)
    .filter((k): k is string => Boolean(k))
    .sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
  return kickoffs[0] ?? p.datePublished;
}

export function isForDay(p: Prediction, key: string): boolean {
  const kickoffs = p.selections.map((s) => s.kickoff).filter((k): k is string => Boolean(k));
  if (kickoffs.length > 0) return kickoffs.some((k) => dayKey(new Date(k)) === key);
  return dayKey(new Date(p.datePublished)) === key;
}

export function formatDay(iso: string, opts: { weekday?: boolean } = {}): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: PREDICTIONS_TZ,
    weekday: opts.weekday ? "short" : undefined,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

export function formatKickoff(iso: string): string {
  const d = new Date(iso);
  const day = new Intl.DateTimeFormat("en-GB", {
    timeZone: PREDICTIONS_TZ,
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(d);
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: PREDICTIONS_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
  return `${day}, ${time} ${PREDICTIONS_TZ_LABEL}`;
}

/** "2026-11" — month bucket in the matchday timezone. */
export function monthKey(iso: string): string {
  return dayKey(new Date(iso)).slice(0, 7);
}

export function formatMonthKey(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, 15))
  );
}

// ── Statistics ───────────────────────────────────────────────────────────────

export function computeStats(predictions: Prediction[]): PredictionStats {
  const stats: PredictionStats = {
    total: predictions.length,
    won: 0,
    lost: 0,
    void: 0,
    pending: 0,
    postponed: 0,
    winRate: null,
    decided: 0,
    profit: null,
  };

  // Match analysis pieces without a selection aren't bets — they don't
  // belong in a win/loss record.
  const bets = predictions.filter((p) => p.selections.length > 0);
  stats.total = bets.length;

  let units = 0;
  let staked = 0;
  let profitComplete = true;

  for (const p of bets) {
    const status = effectiveStatus(p);
    stats[status] += 1;
    if (status === "won" || status === "lost") {
      const odds = settlementOdds(p);
      if (odds === null || p.stake === null) {
        profitComplete = false;
        continue;
      }
      staked += p.stake;
      units += status === "won" ? p.stake * (odds - 1) : -p.stake;
    }
  }

  stats.decided = stats.won + stats.lost;
  if (stats.decided >= MIN_DECIDED_FOR_WIN_RATE) {
    stats.winRate = stats.won / stats.decided;
  }
  if (profitComplete && stats.decided >= MIN_DECIDED_FOR_WIN_RATE && staked > 0) {
    stats.profit = { units: round2(units), staked: round2(staked), roi: units / staked };
  }
  return stats;
}

// ── Text helpers ─────────────────────────────────────────────────────────────

export function matchupLabel(s: Pick<Selection, "home" | "away">): string {
  if (s.home && s.away) return `${s.home} vs ${s.away}`;
  return s.home || s.away || "";
}

function plainText(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:–-]+$/, "")}…`;
}

export function selectionCountLabel(n: number): string {
  return `${n} ${n === 1 ? "match" : "matches"}`;
}

/** Page <title> (the layout appends " | Fena Daily"). */
export function seoTitle(p: Prediction): string {
  let base = p.title;
  if (p.type === "single" && p.selections.length === 1 && !/predict/i.test(base)) {
    const label = matchupLabel(p.selections[0]);
    if (label) base = `${label} Prediction`;
  }
  const hasCode = Boolean(p.booking?.code);
  if (hasCode && !/code/i.test(base) && base.length <= 44) base = `${base} & Booking Code`;
  return base;
}

/** Meta / OG description, generated from the prediction's real content. */
export function seoDescription(p: Prediction): string {
  if (p.excerpt) return truncate(p.excerpt, 158);

  const n = p.selections.length;
  const hasCode = Boolean(p.booking?.code);
  const bookie = p.booking?.bookmaker;
  if (p.type === "single" && n === 1) {
    const s = p.selections[0];
    const label = matchupLabel(s);
    return truncate(
      `${label} prediction${s.competition ? ` (${s.competition})` : ""}: ${s.pick || "our selection"} with match analysis${
        hasCode ? `${bookie ? ` and a ${bookie}` : " and a"} booking code` : ""
      }. View the full prediction on Fena Daily.`,
      158
    );
  }
  if (n > 0) {
    const fixtures = p.selections.slice(0, 2).map(matchupLabel).filter(Boolean).join(", ");
    return truncate(
      `${selectionCountLabel(n)} ${typeLabel(p).toLowerCase()} selections${fixtures ? ` including ${fixtures}` : ""}, with analysis${
        hasCode ? `${bookie ? ` and a ${bookie}` : " and a"} booking code` : ""
      }. View the full prediction on Fena Daily.`,
      158
    );
  }
  const text = plainText(p.content);
  if (text) return truncate(text, 158);
  return "Football prediction and match analysis on Fena Daily.";
}

/** Short message used as the share text (WhatsApp, X, Telegram, native). */
export function shareText(p: Prediction): string {
  const n = p.selections.length;
  const bits: string[] = [];
  if (n > 1) bits.push(selectionCountLabel(n));
  const odds = totalOdds(p);
  if (odds && n > 1) bits.push(`${odds.value.toFixed(2)} odds`);
  if (p.booking?.code) bits.push(`${p.booking.bookmaker ? `${p.booking.bookmaker} ` : ""}booking code inside`);
  return bits.length > 0 ? `${p.title} (${bits.join(" · ")})` : p.title;
}

/** Content worth indexing: some analysis or at least one selection. */
export function isIndexable(p: Prediction): boolean {
  return p.selections.length > 0 || plainText(p.content).length >= 200;
}

// ── Share links ──────────────────────────────────────────────────────────────

export type ShareTarget = "whatsapp" | "x" | "telegram" | "facebook";

export const SHARE_HASHTAGS = ["FootballPredictions"];

export function buildShareLinks(url: string, text: string): Record<ShareTarget, string> {
  const enc = encodeURIComponent;
  return {
    whatsapp: `https://wa.me/?text=${enc(`${text}\n${url}`)}`,
    x: `https://twitter.com/intent/tweet?text=${enc(text)}&url=${enc(url)}&hashtags=${enc(SHARE_HASHTAGS.join(","))}`,
    telegram: `https://t.me/share/url?url=${enc(url)}&text=${enc(text)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`,
  };
}

/** Route params come from the URL; only accept what WordPress could have produced. */
export function isPlausibleSlug(slug: string): boolean {
  return slug.length > 0 && slug.length <= 200 && /^[a-z0-9%_-]+$/i.test(slug);
}

// ── Grouping ─────────────────────────────────────────────────────────────────

/** Two or more legs make a ticket an accumulator, whatever its market. */
export function isAccumulator(p: Pick<Prediction, "type" | "selections">): boolean {
  return p.type === "accumulator" || p.selections.length >= 2;
}

export function isSingle(p: Pick<Prediction, "type" | "selections">): boolean {
  return !isAccumulator(p) && p.type !== "analysis";
}

/** Featured pick: newest prediction flagged featured, else null. */
export function pickFeatured(list: Prediction[]): Prediction | null {
  return list.find((p) => p.featured) ?? null;
}

/** Related: same type first, then most recent; never the prediction itself. */
export function relatedPredictions(current: Prediction, list: Prediction[], limit = 3): Prediction[] {
  const others = list.filter((p) => p.slug !== current.slug);
  const sameType = others.filter((p) => p.type === current.type);
  const rest = others.filter((p) => p.type !== current.type);
  return [...sameType, ...rest].slice(0, limit);
}
