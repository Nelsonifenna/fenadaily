// Domain model for FenaDaily Predictions. Content is authored in WordPress
// (see wordpress/fenadaily-predictions/) and mapped into these types by
// src/predictions/data.ts. Every optional field is genuinely optional —
// pages must render sensibly without it and never invent a value.

export type PredictionType = "single" | "accumulator" | "goals" | "btts" | "over-under" | "analysis";

export type AccaKind = "daily" | "weekend" | "high-odds" | "short";

export type Outcome = "pending" | "won" | "lost" | "void" | "postponed";

/** Editor-declared code status; `null` = the editor hasn't verified it. */
export type DeclaredCodeStatus = "active" | "expired" | "unavailable" | null;

/** What visitors see. "unverified" = a code exists but nobody confirmed it still works. */
export type CodeStatus = "active" | "unverified" | "expired" | "unavailable" | "not-provided";

export type Selection = {
  home: string;
  away: string;
  competition: string;
  /** ISO 8601 with offset, or null when the editor didn't set one. */
  kickoff: string | null;
  market: string;
  pick: string;
  odds: number | null;
  /** Final score as typed by the editor, e.g. "2-1". */
  result: string;
  status: Outcome;
};

export type BookingCode = {
  code: string;
  bookmaker: string;
  bookmakerUrl: string;
  declaredStatus: DeclaredCodeStatus;
  /** YYYY-MM-DD */
  expires: string | null;
};

export type StatusLogEntry = { from: Outcome; to: Outcome; at: string };

export type Prediction = {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  /** Sanitized analysis HTML. Empty string on list fetches. */
  content: string;
  type: PredictionType;
  accaKind: AccaKind | null;
  /** Status as set by the editor (before derivation from legs). */
  declaredStatus: Outcome;
  featured: boolean;
  /** ISO 8601 (UTC) */
  datePublished: string;
  dateModified: string;
  image: string;
  imageAlt: string;
  selections: Selection[];
  /** Total odds typed by the editor, if any. */
  declaredTotalOdds: number | null;
  stake: number | null;
  /** 1–5, subjective */
  confidence: number | null;
  riskNote: string;
  resultNote: string;
  settledAt: string | null;
  statusLog: StatusLogEntry[];
  booking: BookingCode | null;
};

export type TotalOdds = { value: number; source: "provided" | "calculated" };

export type PredictionStats = {
  total: number;
  won: number;
  lost: number;
  void: number;
  pending: number;
  postponed: number;
  /** won / (won + lost), only when enough predictions are decided. */
  winRate: number | null;
  decided: number;
  /** Only when every won/lost prediction has odds AND a stake. */
  profit: { units: number; staked: number; roi: number } | null;
};
