// Automatic settlement of predictions from football provider results.
//
// Pure and dependency-free (type-only imports) so it can be unit tested
// with `node --test` — see tests/predictions-settle.test.mjs. The data
// layer (data.ts) fetches provider matches and applies this; pages then
// show settled status without anyone editing WordPress.
//
// Manual WordPress status always wins: only selections still "pending"
// are auto-settled, and a declared overall status is never overridden
// (effectiveStatus in logic.ts already gives the editor priority).
//
// 1UP honesty: a SportyBet 1UP selection wins the moment its team leads
// by one goal. Goal-by-goal timelines are a paid football-data.org tier,
// so on the free tier we settle only what the evidence proves:
//   - picked team won, or led at half-time, or leads live  -> won
//   - picked team scored no goals (0-0, or lost/drew to nil) -> lost,
//     it can never have led
//   - anything else (e.g. drew 2-2 after trailing at half-time) is
//     genuinely ambiguous from full-time + half-time scores alone, so
//     the leg stays pending for manual confirmation rather than guessing.
// An accumulator with another lost leg still settles lost overall via
// deriveFromSelections, so ambiguity only delays all-win tickets.

import type { Outcome, Prediction, Selection } from "./types";
import type { MatchSummary } from "../football/types";

// ── Team name matching ───────────────────────────────────────────────────────
// WordPress selections use plain spellings ("Atletico Madrid",
// "Bodo/Glimt", "Inter Milan"); the provider uses official names
// ("Club Atlético de Madrid", "FK Bodø/Glimt", "FC Internazionale
// Milano"). Normalise accents and punctuation, drop club-form stopwords,
// then accept equality or token containment either way.

const STOPWORDS = new Set([
  "fc", "cf", "sc", "rc", "fk", "ac", "as", "ss", "us", "cd", "sd", "ca",
  "club", "de", "del", "la", "balompie", "calcio", "football", "futbol",
  "1907", "04", "05", "1899", "1846",
]);

const ALIASES: Record<string, string> = {
  inter: "internazionale",
  milan: "milano",
  atletico: "atletico",
  spurs: "tottenham",
  wolves: "wolverhampton",
  psg: "paris",
  man: "manchester",
  utd: "united",
};

export function teamTokens(name: string): Set<string> {
  const cleaned = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ø/g, "o")
    .replace(/æ/g, "ae")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  const tokens = cleaned
    .split(/\s+/)
    .filter((t) => t && !STOPWORDS.has(t))
    .map((t) => ALIASES[t] ?? t);
  return new Set(tokens);
}

const AMBIGUOUS_TOKENS = new Set(["madrid", "united", "real", "paris", "milano", "city", "rovers", "wanderers", "athletic", "sporting"]);
export function sameTeam(a: string, b: string): boolean {
  const ta = teamTokens(a);
  const tb = teamTokens(b);
  if (ta.size === 0 || tb.size === 0) return false;
  // A lone generic token (Madrid, United, Paris, Milan) matches several
  // clubs; only exact equality of the full token sets is safe then.
  const smaller = ta.size <= tb.size ? ta : tb;
  if (smaller.size === 1 && AMBIGUOUS_TOKENS.has([...smaller][0])) {
    return ta.size === tb.size && [...ta].every((x) => tb.has(x));
  }
  const subset = (x: Set<string>, y: Set<string>) => [...x].every((t) => y.has(t));
  return subset(ta, tb) || subset(tb, ta);
}

function dayDiff(aIso: string, bIso: string): number {
  const a = Date.parse(aIso.slice(0, 10));
  const b = Date.parse(bIso.slice(0, 10));
  if (!Number.isFinite(a) || !Number.isFinite(b)) return Infinity;
  return Math.abs(a - b) / 86_400_000;
}

/** Provider match for a selection: same pairing, kickoff within a day. */
export function findMatch(selection: Selection, matches: MatchSummary[]): MatchSummary | null {
  if (!selection.home || !selection.away) return null;
  const candidates = matches.filter(
    (m) => sameTeam(selection.home, m.homeTeam.name) && sameTeam(selection.away, m.awayTeam.name)
  );
  if (candidates.length === 0) return null;
  if (!selection.kickoff) return candidates.length === 1 ? candidates[0] : null;
  const near = candidates
    .map((m) => ({ m, diff: dayDiff(selection.kickoff as string, m.kickoff) }))
    .filter((c) => c.diff <= 1)
    .sort((a, b) => a.diff - b.diff);
  return near[0]?.m ?? null;
}

// ── Pick parsing ─────────────────────────────────────────────────────────────

type ParsedPick =
  | { kind: "1x2"; side: "home" | "away" | "draw"; oneUp: boolean }
  | { kind: "btts"; yes: boolean }
  | { kind: "over-under"; over: boolean; line: number }
  | null;

export function parsePick(selection: Selection): ParsedPick {
  const text = `${selection.market} ${selection.pick}`.toLowerCase();
  // Markets this settler does not model must stay pending for manual
  // settlement, never settle as plain 1X2/BTTS/O-U.
  if (/double chance|draw no bet|handicap|to nil|corners|cards|booking|half|first goal|anytime|scorer|&| and /.test(text)) return null;
  const oneUp = /1\s*up/.test(text);

  // Pick first: market text like "Over/Under 2.5" contains both words.
  const ou =
    selection.pick.toLowerCase().match(/\b(over|under)\s*(\d+(?:\.\d+)?)/) ??
    text.match(/\b(over|under)\s*(\d+(?:\.\d+)?)/);
  if (ou) return { kind: "over-under", over: ou[1] === "over", line: Number(ou[2]) };

  if (/btts|both teams to score/.test(text)) {
    if (/\bno\b/.test(selection.pick.toLowerCase())) return { kind: "btts", yes: false };
    return { kind: "btts", yes: true };
  }

  if (/\bhome\b/.test(text) || selection.pick.trim() === "1") return { kind: "1x2", side: "home", oneUp };
  if (/\baway\b/.test(text) || selection.pick.trim() === "2") return { kind: "1x2", side: "away", oneUp };
  if (/\bdraw\b/.test(text) || selection.pick.trim().toLowerCase() === "x") {
    return { kind: "1x2", side: "draw", oneUp: false };
  }
  // Pick naming the team itself, e.g. "Real Madrid to win".
  if (selection.home && sameTeam(selection.pick.replace(/to win|win/gi, ""), selection.home)) {
    return { kind: "1x2", side: "home", oneUp };
  }
  if (selection.away && sameTeam(selection.pick.replace(/to win|win/gi, ""), selection.away)) {
    return { kind: "1x2", side: "away", oneUp };
  }
  return null;
}

// ── Settlement ───────────────────────────────────────────────────────────────

/**
 * Outcome for one selection from its provider match, or null to leave it
 * pending (not finished, unparseable pick, or ambiguous 1UP evidence).
 */
export function settleSelection(selection: Selection, match: MatchSummary): Outcome | null {
  if (match.status === "postponed" || match.status === "cancelled") return "postponed";

  const pick = parsePick(selection);
  if (!pick) return null;

  const { home, away, halfTimeHome, halfTimeAway } = match.score;
  const live = match.status === "live" || match.status === "paused";

  // 1UP locks in the moment the picked team leads by one, live included.
  if (live) {
    if (pick.kind === "1x2" && pick.oneUp && home !== null && away !== null) {
      if (pick.side === "home" && home > away) return "won";
      if (pick.side === "away" && away > home) return "won";
    }
    return null;
  }

  if (match.status !== "finished" || home === null || away === null) return null;

  if (pick.kind === "btts") {
    const both = home > 0 && away > 0;
    return both === pick.yes ? "won" : "lost";
  }
  if (pick.kind === "over-under") {
    const total = home + away;
    if (total === pick.line) return "void";
    return (total > pick.line) === pick.over ? "won" : "lost";
  }
  if (pick.side === "draw") return home === away ? "won" : "lost";

  const picked = pick.side === "home" ? home : away;
  const opponent = pick.side === "home" ? away : home;

  if (!pick.oneUp) return picked > opponent ? "won" : "lost";

  // 1UP, from evidence only (see header comment).
  if (picked > opponent) return "won";
  if (picked === 0) return "lost"; // never scored, never led
  const htPicked = pick.side === "home" ? halfTimeHome : halfTimeAway;
  const htOpponent = pick.side === "home" ? halfTimeAway : halfTimeHome;
  if (htPicked !== null && htPicked !== undefined && htOpponent !== null && htOpponent !== undefined) {
    if (htPicked > htOpponent) return "won"; // led at half-time
    // Trailing or level at half-time, then scored without winning: the
    // lead may or may not have happened. Ambiguous, leave pending.
  }
  return null;
}

/**
 * Apply provider results to every still-pending selection. Returns new
 * objects; inputs are not mutated. Selections the editor already settled
 * keep their status (manual override), but still gain the final score
 * for display when the provider has it and WordPress does not.
 */
export function applyAutoSettlement(predictions: Prediction[], matches: MatchSummary[]): Prediction[] {
  if (matches.length === 0) return predictions;
  return predictions.map((p) => {
    let changed = false;
    const selections = p.selections.map((s) => {
      const match = findMatch(s, matches);
      if (!match) return s;
      const next = { ...s };
      if (match.status === "finished" && match.score.home !== null && match.score.away !== null && !next.result) {
        next.result = `${match.score.home}-${match.score.away}`;
        changed = true;
      }
      if (next.status === "pending") {
        const outcome = settleSelection(s, match);
        if (outcome) {
          next.status = outcome;
          changed = true;
        }
      }
      return next;
    });
    return changed ? { ...p, selections } : p;
  });
}
