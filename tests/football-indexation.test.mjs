import { test } from "node:test";
import assert from "node:assert/strict";
import { isIndexableMatch, selectIndexableMatches, isIndexableDateSlug, isPopularTeamSlug, parseValidDateSlug } from "../src/football/indexation.ts";
import { chunkInclusiveRange, isKickoffInRange } from "../src/football/date-range.ts";

const NOW = new Date("2026-12-14T12:00:00Z");
const match = (over = {}) => ({
  id: "1",
  slug: "arsenal-fc-vs-chelsea-fc-december-20-2026",
  competition: { id: "1", name: "Premier League", slug: "premier-league" },
  kickoff: "2026-12-20T17:30:00Z",
  status: "scheduled",
  homeTeam: { id: "1", name: "Arsenal FC", slug: "arsenal-fc" },
  awayTeam: { id: "2", name: "Chelsea FC", slug: "chelsea-fc" },
  score: { home: null, away: null },
  ...over,
});

test("near-term major competition match is indexable", () => {
  assert.equal(isIndexableMatch(match(), NOW), true);
});

test("far future match is not indexable", () => {
  assert.equal(isIndexableMatch(match({ kickoff: "2027-04-24T15:00:00Z" }), NOW), false);
});

test("old finished match is not indexable", () => {
  assert.equal(
    isIndexableMatch(match({ kickoff: "2026-11-01T15:00:00Z", status: "finished", score: { home: 2, away: 1 } }), NOW),
    false,
  );
});

test("recent finished match with score is indexable, without score is not", () => {
  const base = { kickoff: "2026-12-13T15:00:00Z", status: "finished" };
  assert.equal(isIndexableMatch(match({ ...base, score: { home: 2, away: 1 } }), NOW), true);
  assert.equal(isIndexableMatch(match(base), NOW), false);
});

test("minor competition needs a popular team", () => {
  const minor = { competition: { id: "9", name: "EFL Championship", slug: "championship" } };
  assert.equal(
    isIndexableMatch(
      match({
        ...minor,
        homeTeam: { id: "3", name: "Hull City AFC", slug: "hull-city-afc" },
        awayTeam: { id: "5", name: "Coventry City FC", slug: "coventry-city-fc" },
      }),
      NOW,
    ),
    false,
  );
  assert.equal(
    isIndexableMatch(
      match({
        ...minor,
        homeTeam: { id: "3", name: "Hull City AFC", slug: "hull-city-afc" },
        awayTeam: { id: "4", name: "Tottenham Hotspur FC", slug: "tottenham-hotspur-fc" },
      }),
      NOW,
    ),
    true,
  );
});

test("postponed and cancelled matches are not indexable", () => {
  assert.equal(isIndexableMatch(match({ status: "postponed" }), NOW), false);
  assert.equal(isIndexableMatch(match({ status: "cancelled" }), NOW), false);
});

test("selection dedupes and sorts by kickoff", () => {
  const later = match({ id: "2", slug: "b", kickoff: "2026-12-19T15:00:00Z" });
  const earlier = match({ id: "3", slug: "a", kickoff: "2026-12-15T15:00:00Z" });
  assert.deepEqual(selectIndexableMatches([later, earlier, earlier], NOW).map((m) => m.slug), ["a", "b"]);
});

test("date slug window is timezone safe", () => {
  assert.equal(isIndexableDateSlug("december-14-2026", NOW), true);
  assert.equal(isIndexableDateSlug("december-21-2026", NOW), true);
  assert.equal(isIndexableDateSlug("december-22-2026", NOW), false);
  assert.equal(isIndexableDateSlug("november-14-2026", NOW), false);
  assert.equal(isIndexableDateSlug("not-a-date", NOW), false);
});

test("single day range sends an exclusive end one day later", () => {
  assert.deepEqual(chunkInclusiveRange("2026-12-14", "2026-12-14"), [
    { from: "2026-12-14", toExclusive: "2026-12-15" },
  ]);
});

test("wide range chunks within the provider cap", () => {
  const chunks = chunkInclusiveRange("2026-12-11", "2026-12-24");
  assert.equal(chunks.length, 2);
  assert.deepEqual(chunks[0], { from: "2026-12-11", toExclusive: "2026-12-20" });
  assert.deepEqual(chunks[1], { from: "2026-12-20", toExclusive: "2026-12-25" });
  assert.equal(isKickoffInRange("2026-12-24T20:00:00Z", "2026-12-11", "2026-12-24"), true);
  assert.equal(isKickoffInRange("2026-12-25T20:00:00Z", "2026-12-11", "2026-12-24"), false);
});

test("popular team matching respects token boundaries", () => {
  assert.equal(isPopularTeamSlug("queens-park-rangers-fc"), false);
  assert.equal(isPopularTeamSlug("rangers-fc"), true);
  assert.equal(isPopularTeamSlug("arsenal-fc"), true);
  assert.equal(isPopularTeamSlug("fc-internazionale-milano"), true);
});

import { resolutionRangeForDate } from "../src/football/date-range.ts";

test("slug lookup inside indexation window reuses the sitemap window", () => {
  assert.deepEqual(resolutionRangeForDate("2026-12-11", "2026-12-14", 3, 10), {
    from: "2026-12-11",
    to: "2026-12-24",
  });
  assert.deepEqual(resolutionRangeForDate("2026-12-20", "2026-12-14", 3, 10), {
    from: "2026-12-11",
    to: "2026-12-24",
  });
});

test("slug lookup outside indexation window fetches a single day", () => {
  assert.deepEqual(resolutionRangeForDate("2027-04-24", "2026-12-14", 3, 10), {
    from: "2027-04-24",
    to: "2027-04-24",
  });
  assert.deepEqual(resolutionRangeForDate("2026-11-01", "2026-12-14", 3, 10), {
    from: "2026-11-01",
    to: "2026-11-01",
  });
});

test("date slugs must be real canonical calendar dates", () => {
  assert.equal(parseValidDateSlug("december-14-2026"), "2026-12-14");
  assert.equal(parseValidDateSlug("february-31-2026"), null);
  assert.equal(parseValidDateSlug("banana-99-2026"), null);
  assert.equal(parseValidDateSlug("december-04-2026"), null);
  assert.equal(isIndexableDateSlug("february-31-2026", NOW), false);
});
