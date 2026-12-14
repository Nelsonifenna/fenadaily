// Inclusive date-range chunking for providers with a capped window.
//
// football-data.org treats dateTo as exclusive and rejects ranges wider
// than 10 days on the free tier. A single-day request sent as
// dateFrom=dateTo therefore returns nothing, and an 18-day sitemap range
// errors outright. Chunking into short inclusive windows, then sending
// each window with an exclusive end one day later, fixes both.

export type DateChunk = { from: string; toExclusive: string };

const DAY_MS = 24 * 60 * 60 * 1000;

function parseIsoDate(value: string): number | null {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const time = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(time) ? null : time;
}

function toIsoDate(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

export function chunkInclusiveRange(from: string, to: string, maxDays = 9): DateChunk[] {
  const start = parseIsoDate(from);
  const end = parseIsoDate(to);
  if (start === null || end === null || end < start || maxDays < 1) return [];
  const chunks: DateChunk[] = [];
  for (let cursor = start; cursor <= end; cursor += maxDays * DAY_MS) {
    const chunkEnd = Math.min(cursor + (maxDays - 1) * DAY_MS, end);
    chunks.push({ from: toIsoDate(cursor), toExclusive: toIsoDate(chunkEnd + DAY_MS) });
  }
  return chunks;
}

export function isKickoffInRange(kickoffIso: string, from: string, to: string): boolean {
  const day = kickoffIso.slice(0, 10);
  return day >= from && day <= to;
}
