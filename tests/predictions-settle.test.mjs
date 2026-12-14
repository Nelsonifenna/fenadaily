// Unit tests for src/predictions/settle.ts — run with `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyAutoSettlement, sameTeam, settleSelection } from "../src/predictions/settle.ts";
import { effectiveStatus } from "../src/predictions/logic.ts";

const sel = (over = {}) => ({
  home: "Arsenal", away: "Chelsea", competition: "Premier League",
  kickoff: "2026-12-09T21:00:00+01:00", market: "1X2", pick: "Home win (1UP)",
  odds: 1.8, result: "", status: "pending", ...over,
});

const match = (home, away, score, over = {}) => ({
  id: "1", slug: "x", competition: { id: "1", name: "UEFA Champions League", slug: "champions-league" },
  kickoff: "2026-12-09T20:00:00Z", status: "finished",
  homeTeam: { id: "1", name: home, slug: "h" }, awayTeam: { id: "2", name: away, slug: "a" },
  score, ...over,
});

const pred = (selections, over = {}) => ({
  id: 1, slug: "p", title: "P", excerpt: "", content: "", type: "accumulator",
  accaKind: "daily", declaredStatus: "pending", featured: false,
  datePublished: "2026-12-09T08:00:00Z", dateModified: "2026-12-09T08:00:00Z",
  image: "", imageAlt: "", selections, declaredTotalOdds: 15.57, stake: null,
  confidence: null, riskNote: "", resultNote: "", settledAt: null, statusLog: [],
  booking: null, ...over,
});

// 9 December 2026, provider official names, half-time scores included.
const dec9Selections = [
  sel({ home: "Real Betis", away: "Como 1907", pick: "Away win (1UP)" }),
  sel({ home: "Arsenal", away: "Real Madrid", pick: "Away win (1UP)" }),
  sel({ home: "Borussia Dortmund", away: "Inter Milan", pick: "Home win (1UP)" }),
  sel({ home: "Lens", away: "Bodo/Glimt", pick: "Away win (1UP)" }),
  sel({ home: "PSV Eindhoven", away: "Atletico Madrid", pick: "Away win (1UP)" }),
  sel({ home: "Stuttgart", away: "Lille", pick: "Home win (1UP)" }),
];
const dec9Matches = [
  match("Real Betis Balompié", "Como 1907", { home: 0, away: 0, halfTimeHome: 0, halfTimeAway: 0 }),
  match("Arsenal FC", "Real Madrid CF", { home: 2, away: 4, halfTimeHome: 1, halfTimeAway: 2 }),
  match("Borussia Dortmund", "FC Internazionale Milano", { home: 2, away: 1, halfTimeHome: 1, halfTimeAway: 0 }),
  match("RC Lens", "FK Bodø/Glimt", { home: 4, away: 0, halfTimeHome: 2, halfTimeAway: 0 }),
  match("PSV", "Club Atlético de Madrid", { home: 1, away: 1, halfTimeHome: 0, halfTimeAway: 1 }),
  match("VfB Stuttgart", "LOSC Lille", { home: 0, away: 1, halfTimeHome: 0, halfTimeAway: 0 }),
];

test("team matching handles accents, prefixes and plain spellings", () => {
  assert.ok(sameTeam("Atletico Madrid", "Club Atlético de Madrid"));
  assert.ok(sameTeam("Bodo/Glimt", "FK Bodø/Glimt"));
  assert.ok(sameTeam("Inter Milan", "FC Internazionale Milano"));
  assert.ok(sameTeam("PSV Eindhoven", "PSV"));
  assert.ok(!sameTeam("Arsenal", "Chelsea"));
});

test("9 December accumulator settles 3 won, 3 lost, lost overall", () => {
  const [p] = applyAutoSettlement([pred(dec9Selections)], dec9Matches);
  assert.deepEqual(p.selections.map((s) => s.status), ["lost", "won", "won", "lost", "won", "lost"]);
  assert.deepEqual(p.selections.map((s) => s.result), ["0-0", "2-4", "2-1", "4-0", "1-1", "0-1"]);
  assert.equal(effectiveStatus(p), "lost");
});

test("1UP draw with half-time lead wins, ambiguous draw stays pending", () => {
  const s = sel({ pick: "Away win (1UP)" });
  assert.equal(settleSelection(s, match("Arsenal FC", "Chelsea FC",
    { home: 1, away: 1, halfTimeHome: 0, halfTimeAway: 1 })), "won");
  // Level at half-time, 2-2 full time: lead order unknown, do not guess.
  assert.equal(settleSelection(s, match("Arsenal FC", "Chelsea FC",
    { home: 2, away: 2, halfTimeHome: 1, halfTimeAway: 1 })), null);
  // Scored but lost without half-time lead: may have led, ambiguous.
  assert.equal(settleSelection(s, match("Arsenal FC", "Chelsea FC",
    { home: 2, away: 1, halfTimeHome: 1, halfTimeAway: 0 })), null);
});

test("1UP live lead locks in, regular pick waits for full time", () => {
  const live = match("Arsenal FC", "Chelsea FC", { home: 1, away: 0 }, { status: "live" });
  assert.equal(settleSelection(sel(), live), "won");
  assert.equal(settleSelection(sel({ pick: "Home win" }), live), null);
});

test("regular markets settle from full-time score", () => {
  const m = match("Arsenal FC", "Chelsea FC", { home: 2, away: 1, halfTimeHome: 1, halfTimeAway: 0 });
  assert.equal(settleSelection(sel({ pick: "Home win" }), m), "won");
  assert.equal(settleSelection(sel({ pick: "Draw" }), m), "lost");
  assert.equal(settleSelection(sel({ market: "BTTS", pick: "Yes" }), m), "won");
  assert.equal(settleSelection(sel({ market: "Over/Under 2.5", pick: "Over 2.5" }), m), "won");
  assert.equal(settleSelection(sel({ market: "Over/Under 3", pick: "Over 3" }), m), "void");
});

test("manual WordPress status is never overridden", () => {
  const manual = pred([sel({ status: "won" })], { declaredStatus: "won" });
  const [p] = applyAutoSettlement([manual],
    [match("Arsenal FC", "Chelsea FC", { home: 0, away: 3, halfTimeHome: 0, halfTimeAway: 1 })]);
  assert.equal(p.selections[0].status, "won");
  assert.equal(p.selections[0].result, "0-3"); // score still filled for display
  assert.equal(effectiveStatus(p), "won");
});

test("postponed match marks leg postponed, acca stays pending", () => {
  const [p] = applyAutoSettlement([pred([sel()])],
    [match("Arsenal FC", "Chelsea FC", { home: null, away: null }, { status: "postponed" })]);
  assert.equal(p.selections[0].status, "postponed");
  assert.equal(effectiveStatus(p), "pending");
});

test("no provider match leaves prediction untouched", () => {
  const p0 = pred([sel()]);
  const [p] = applyAutoSettlement([p0], []);
  assert.equal(p, p0);
});

test("unmodelled markets and ambiguous team tokens never auto-settle", () => {
  assert.equal(sameTeam("Milan", "FC Internazionale Milano"), false);
  assert.equal(sameTeam("Madrid", "Real Madrid CF"), false);
  const dc = sel({ market: "Double Chance", pick: "Home or Draw" });
  const m = { homeTeam: { name: "Arsenal FC" }, awayTeam: { name: "Chelsea FC" }, kickoff: "2026-12-09T20:00:00Z", status: "finished", score: { home: 0, away: 0, halfTimeHome: 0, halfTimeAway: 0 } };
  assert.equal(settleSelection(dc, m), null);
});
