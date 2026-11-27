// Unit tests for src/predictions/logic.ts — run with `npm test`.
// Node 22.18+/24 strips TypeScript types natively, so no build step or test
// framework dependency is needed.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  effectiveStatus,
  deriveFromSelections,
  totalOdds,
  settlementOdds,
  codeStatus,
  computeStats,
  buildShareLinks,
  seoTitle,
  seoDescription,
  shareText,
  isIndexable,
  isForDay,
  dayKey,
  isAccumulator,
  isSingle,
  isPlausibleSlug,
  formatKickoff,
  MIN_DECIDED_FOR_WIN_RATE,
} from "../src/predictions/logic.ts";

const sel = (over = {}) => ({
  home: "Arsenal",
  away: "Chelsea",
  competition: "Premier League",
  kickoff: "2026-11-28T15:00:00+01:00",
  market: "Over/Under 2.5",
  pick: "Over 2.5",
  odds: 1.8,
  result: "",
  status: "pending",
  ...over,
});

const pred = (over = {}) => ({
  id: 1,
  slug: "weekend-accumulator",
  title: "Weekend Accumulator",
  excerpt: "",
  content: "",
  type: "accumulator",
  accaKind: null,
  declaredStatus: "pending",
  featured: false,
  datePublished: "2026-11-27T08:00:00.000Z",
  dateModified: "2026-11-27T08:00:00.000Z",
  image: "",
  imageAlt: "",
  selections: [sel(), sel({ home: "Lagos FC", away: "Kano Pillars", odds: 2.0 })],
  declaredTotalOdds: null,
  stake: null,
  confidence: null,
  riskNote: "",
  resultNote: "",
  settledAt: null,
  statusLog: [],
  booking: null,
  ...over,
});

test("status: any lost leg loses the accumulator", () => {
  assert.equal(deriveFromSelections([sel({ status: "won" }), sel({ status: "lost" })]), "lost");
  assert.equal(deriveFromSelections([sel({ status: "won" }), sel({ status: "pending" })]), "pending");
  assert.equal(deriveFromSelections([sel({ status: "won" }), sel({ status: "void" })]), "won");
  assert.equal(deriveFromSelections([sel({ status: "void" }), sel({ status: "void" })]), "void");
  assert.equal(deriveFromSelections([]), "pending");
});

test("status: an explicit editor status overrides the legs", () => {
  const p = pred({ declaredStatus: "void", selections: [sel({ status: "lost" })] });
  assert.equal(effectiveStatus(p), "void");
  assert.equal(effectiveStatus(pred({ selections: [sel({ status: "lost" })] })), "lost");
});

test("odds: provided total wins, otherwise product of legs, null if any leg lacks odds", () => {
  assert.deepEqual(totalOdds(pred({ declaredTotalOdds: 4 })), { value: 4, source: "provided" });
  assert.deepEqual(totalOdds(pred()), { value: 3.6, source: "calculated" });
  assert.equal(totalOdds(pred({ selections: [sel(), sel({ odds: null })] })), null);
  assert.deepEqual(totalOdds(pred({ selections: [sel({ odds: 1.5 })] })), { value: 1.5, source: "provided" });
  assert.equal(totalOdds(pred({ selections: [] })), null);
});

test("odds: void legs drop out of settlement odds", () => {
  const p = pred({ declaredTotalOdds: 3.6, selections: [sel({ status: "won" }), sel({ odds: 2.0, status: "void" })] });
  assert.equal(settlementOdds(p), 1.8);
  // Void leg + a leg without its own odds → can't be valued exactly.
  const q = pred({ declaredTotalOdds: 3.6, selections: [sel({ odds: null, status: "won" }), sel({ status: "void" })] });
  assert.equal(settlementOdds(q), null);
});

test("booking code status", () => {
  const before = new Date("2026-11-28T10:00:00Z");
  const booking = { code: "ABC123", bookmaker: "SportyBet", bookmakerUrl: "", declaredStatus: null, expires: null };
  assert.equal(codeStatus(pred(), before), "not-provided");
  assert.equal(codeStatus(pred({ booking }), before), "unverified");
  assert.equal(codeStatus(pred({ booking: { ...booking, declaredStatus: "active" } }), before), "active");
  assert.equal(codeStatus(pred({ booking: { ...booking, declaredStatus: "unavailable" } }), before), "unavailable");
  assert.equal(codeStatus(pred({ booking: { ...booking, expires: "2026-11-27" } }), before), "expired");
  // Settled prediction → code can't be placed any more.
  assert.equal(codeStatus(pred({ booking, declaredStatus: "won" }), before), "expired");
  // All kickoffs have passed.
  assert.equal(codeStatus(pred({ booking: { ...booking, declaredStatus: "active" } }), new Date("2026-11-29T10:00:00Z")), "expired");
});

test("stats: never shows a win rate or ROI from too few results", () => {
  const few = [pred({ declaredStatus: "won", stake: 1 }), pred({ declaredStatus: "lost", stake: 1 })];
  const s = computeStats(few);
  assert.equal(s.won, 1);
  assert.equal(s.lost, 1);
  assert.equal(s.winRate, null);
  assert.equal(s.profit, null);
});

test("stats: win rate and ROI from complete data", () => {
  const list = [];
  for (let i = 0; i < 6; i++) list.push(pred({ slug: `w${i}`, declaredStatus: "won", declaredTotalOdds: 2, stake: 1 }));
  for (let i = 0; i < 4; i++) list.push(pred({ slug: `l${i}`, declaredStatus: "lost", declaredTotalOdds: 2, stake: 1 }));
  list.push(pred({ slug: "v", declaredStatus: "void", stake: 1 }));
  list.push(pred({ slug: "p" }));
  list.push(pred({ slug: "analysis", type: "analysis", selections: [] })); // not a bet
  const s = computeStats(list);
  assert.equal(s.total, 12);
  assert.equal(s.decided, 10);
  assert.ok(s.decided >= MIN_DECIDED_FOR_WIN_RATE);
  assert.equal(s.winRate, 0.6);
  assert.deepEqual(s.profit, { units: 2, staked: 10, roi: 0.2 });
});

test("stats: ROI hidden when any settled prediction lacks a stake", () => {
  const list = [];
  for (let i = 0; i < 10; i++) list.push(pred({ slug: `w${i}`, declaredStatus: "won", declaredTotalOdds: 2, stake: i === 3 ? null : 1 }));
  assert.equal(computeStats(list).profit, null);
  assert.equal(computeStats(list).winRate, 1);
});

test("share links encode text and point at the canonical URL", () => {
  const url = "https://www.fenadaily.com/predictions/arsenal-vs-chelsea";
  const links = buildShareLinks(url, "Arsenal vs Chelsea & more");
  assert.equal(links.whatsapp, `https://wa.me/?text=${encodeURIComponent("Arsenal vs Chelsea & more\n" + url)}`);
  assert.ok(links.x.startsWith("https://twitter.com/intent/tweet?text=Arsenal%20vs%20Chelsea%20%26%20more&url="));
  assert.ok(links.x.includes(`url=${encodeURIComponent(url)}`));
  assert.ok(links.x.includes("hashtags=FootballPredictions"));
  assert.equal(links.telegram, `https://t.me/share/url?url=${encodeURIComponent(url)}&text=Arsenal%20vs%20Chelsea%20%26%20more`);
  assert.equal(links.facebook, `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`);
});

test("SEO title/description come from the prediction's own content", () => {
  const single = pred({ type: "single", title: "Big Sunday pick", selections: [sel()], booking: { code: "X1", bookmaker: "SportyBet", bookmakerUrl: "", declaredStatus: null, expires: null } });
  assert.equal(seoTitle(single), "Arsenal vs Chelsea Prediction & Booking Code");
  assert.match(seoDescription(single), /^Arsenal vs Chelsea prediction \(Premier League\): Over 2\.5 with match analysis and a SportyBet booking code/);
  assert.ok(seoDescription(single).length <= 158);
  assert.equal(seoDescription(pred({ excerpt: "Custom summary." })), "Custom summary.");
  assert.match(seoDescription(pred()), /^2 matches accumulator selections including Arsenal vs Chelsea, Lagos FC vs Kano Pillars/);
  assert.equal(shareText(pred()), "Weekend Accumulator (2 matches · 3.60 odds)");
});

test("indexability, grouping and day matching", () => {
  assert.equal(isIndexable(pred()), true);
  assert.equal(isIndexable(pred({ selections: [], content: "<p>short</p>" })), false);
  assert.equal(isAccumulator(pred()), true);
  assert.equal(isSingle(pred({ type: "btts", selections: [sel()] })), true);
  assert.equal(isSingle(pred({ type: "analysis", selections: [sel()] })), false);
  // 23:30 UTC on the 27th is 00:30 on the 28th in Lagos (UTC+1).
  assert.equal(dayKey(new Date("2026-11-27T23:30:00Z")), "2026-11-28");
  assert.equal(isForDay(pred(), "2026-11-28"), true);
  assert.equal(isForDay(pred(), "2026-11-27"), false);
  assert.equal(formatKickoff("2026-11-28T15:00:00+01:00"), "Sat 28 Nov, 15:00 WAT");
});

test("slug guard rejects path tricks", () => {
  assert.equal(isPlausibleSlug("weekend-accumulator-november-27"), true);
  assert.equal(isPlausibleSlug("../etc"), false);
  assert.equal(isPlausibleSlug("a/b"), false);
  assert.equal(isPlausibleSlug(""), false);
});

// ── Settlement edge cases (pre-deployment audit) ────────────────────────────

const legs = (...statuses) => statuses.map((status) => sel({ status }));

test("settlement: accumulator edge cases", () => {
  assert.equal(deriveFromSelections(legs("void", "void", "void")), "void", "all void → void, never won");
  assert.equal(deriveFromSelections(legs("won", "void")), "won", "win + void → won");
  assert.equal(deriveFromSelections(legs("lost", "void", "void")), "lost", "loss + voids → lost");
  assert.equal(deriveFromSelections(legs("won", "pending")), "pending", "win + pending → pending");
  assert.equal(deriveFromSelections(legs("lost", "pending")), "lost", "a loss settles it even with legs open");
  assert.equal(deriveFromSelections(legs("void", "pending")), "pending", "void + pending → pending");
  assert.equal(deriveFromSelections(legs("won", "won", "won")), "won");
  assert.equal(deriveFromSelections(legs("won", "postponed")), "pending", "postponed leg keeps the ticket open");
  assert.equal(deriveFromSelections([]), "pending", "no selections → pending");
});

test("settlement: missing results stay pending", () => {
  // Score typed but leg result not set → still pending (result, not score, decides).
  assert.equal(deriveFromSelections([sel({ result: "2-1", status: "pending" })]), "pending");
  // Leg with no result and no score.
  assert.equal(deriveFromSelections([sel({ result: "" })]), "pending");
});

test("settlement: singles", () => {
  for (const s of ["won", "lost", "void", "pending"]) {
    assert.equal(effectiveStatus(pred({ type: "single", selections: legs(s) })), s);
  }
  assert.equal(effectiveStatus(pred({ type: "single", selections: legs("postponed") })), "pending");
});

test("settlement: manual override precedence", () => {
  // Explicit editor result beats the legs, in both directions.
  assert.equal(effectiveStatus(pred({ declaredStatus: "won", selections: legs("lost", "won") })), "won");
  assert.equal(effectiveStatus(pred({ declaredStatus: "lost", selections: legs("won", "won") })), "lost");
  assert.equal(effectiveStatus(pred({ declaredStatus: "void", selections: legs("won") })), "void");
  assert.equal(effectiveStatus(pred({ declaredStatus: "postponed", selections: legs("pending") })), "postponed");
  // "pending" is the absence of an override → legs decide.
  assert.equal(effectiveStatus(pred({ declaredStatus: "pending", selections: legs("won", "won") })), "won");
  assert.equal(effectiveStatus(pred({ declaredStatus: "pending", selections: [] })), "pending");
});

test("settlement: all-void tickets never count as wins in stats", () => {
  const list = [];
  for (let i = 0; i < 10; i++) list.push(pred({ slug: `v${i}`, selections: legs("void", "void"), stake: 1, declaredTotalOdds: 3 }));
  const s = computeStats(list);
  assert.equal(s.void, 10);
  assert.equal(s.won, 0);
  assert.equal(s.decided, 0);
  assert.equal(s.winRate, null);
  assert.equal(s.profit, null);
});

test("settlement: win + void pays only the remaining legs", () => {
  const p = pred({ declaredTotalOdds: 3.6, stake: 1, selections: [sel({ odds: 1.8, status: "won" }), sel({ odds: 2.0, status: "void" })] });
  assert.equal(effectiveStatus(p), "won");
  assert.equal(settlementOdds(p), 1.8);
});

test("booking code: expires at the first kickoff, never shown active afterwards", () => {
  const booking = { code: "AbC123", bookmaker: "SportyBet", bookmakerUrl: "", declaredStatus: "active", expires: null };
  const p = pred({
    booking,
    selections: [sel({ kickoff: "2026-11-28T15:00:00+01:00" }), sel({ kickoff: "2026-11-28T20:00:00+01:00" })],
  });
  assert.equal(codeStatus(p, new Date("2026-11-28T13:59:00Z")), "active", "before first kickoff");
  assert.equal(codeStatus(p, new Date("2026-11-28T14:00:00Z")), "expired", "at first kickoff");
  assert.equal(codeStatus(p, new Date("2026-11-28T16:00:00Z")), "expired", "between kickoffs");
  // Unknown kickoffs on some legs: any known kickoff that has passed expires it.
  const partial = pred({ booking, selections: [sel({ kickoff: null }), sel({ kickoff: "2026-11-28T15:00:00+01:00" })] });
  assert.equal(codeStatus(partial, new Date("2026-11-28T16:00:00Z")), "expired");
  // No kickoffs at all + not settled + not expired → editor's status stands.
  assert.equal(codeStatus(pred({ booking, selections: [sel({ kickoff: null })] }), new Date("2030-01-01")), "active");
  // Default (no declared status) is never "active".
  assert.equal(codeStatus(pred({ booking: { ...booking, declaredStatus: null }, selections: [sel({ kickoff: null })] })), "unverified");
  // Settled → expired even if the editor left it marked active.
  assert.equal(codeStatus(pred({ booking, declaredStatus: "lost", selections: [sel({ kickoff: null })] })), "expired");
  // Expiry date is inclusive of that day (Lagos time).
  const dated = pred({ booking: { ...booking, expires: "2026-11-28" }, selections: [sel({ kickoff: null })] });
  assert.equal(codeStatus(dated, new Date("2026-11-28T22:30:00Z")), "active", "23:30 WAT on the expiry day");
  assert.equal(codeStatus(dated, new Date("2026-11-28T23:30:00Z")), "expired", "00:30 WAT the next day");
});
