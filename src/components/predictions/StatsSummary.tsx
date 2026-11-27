import Link from "next/link";
import type { PredictionStats } from "@/predictions/types";
import { MIN_DECIDED_FOR_WIN_RATE } from "@/predictions/logic";

function Stat({ label, value, tone = "text-white" }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-xl bg-white/[0.03] px-4 py-3 ring-1 ring-white/[0.06]">
      <dt className="text-[11px] uppercase tracking-wide text-zinc-500">{label}</dt>
      <dd className={`mt-1 font-mono text-xl font-bold sm:text-2xl ${tone}`}>{value}</dd>
    </div>
  );
}

/**
 * Track record computed from every published prediction. Win rate and ROI
 * only appear once they're statistically meaningful / fully computable —
 * see computeStats() in src/predictions/logic.ts.
 */
export function StatsSummary({ stats, showLink = true }: { stats: PredictionStats; showLink?: boolean }) {
  if (stats.total === 0) return null;
  return (
    <section aria-labelledby="track-record-h" className="rounded-2xl border border-white/10 bg-zinc-950/80 p-5 sm:rounded-[28px] sm:p-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-amber-400">Transparency</p>
          <h2 id="track-record-h" className="mt-1 text-lg font-bold text-white sm:text-xl">Track record</h2>
        </div>
        {showLink && (
          <Link href="/predictions/results" className="text-xs font-medium text-zinc-400 transition-colors hover:text-amber-300">
            Full results history →
          </Link>
        )}
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Published" value={String(stats.total)} />
        <Stat label="Won" value={String(stats.won)} tone="text-emerald-300" />
        <Stat label="Lost" value={String(stats.lost)} tone="text-red-300" />
        <Stat label="Void" value={String(stats.void)} tone="text-zinc-300" />
        <Stat label="Pending" value={String(stats.pending + stats.postponed)} tone="text-zinc-300" />
        {stats.winRate !== null ? (
          <Stat label="Win rate" value={`${(stats.winRate * 100).toFixed(1)}%`} tone="text-amber-200" />
        ) : (
          <div className="rounded-xl bg-white/[0.03] px-4 py-3 ring-1 ring-white/[0.06]">
            <dt className="text-[11px] uppercase tracking-wide text-zinc-500">Win rate</dt>
            <dd className="mt-1 text-xs leading-snug text-zinc-400">Shown after {MIN_DECIDED_FOR_WIN_RATE} settled</dd>
          </div>
        )}
      </dl>

      {stats.profit && (
        <p className="mt-4 text-sm text-zinc-300">
          Profit/loss at the published odds and stakes:{" "}
          <strong className={`font-mono ${stats.profit.units >= 0 ? "text-emerald-300" : "text-red-300"}`}>
            {stats.profit.units >= 0 ? "+" : ""}
            {stats.profit.units.toFixed(2)} units
          </strong>{" "}
          from {stats.profit.staked.toFixed(2)} staked (ROI {(stats.profit.roi * 100).toFixed(1)}%).
        </p>
      )}

      <p className="mt-4 text-xs leading-relaxed text-zinc-500">
        Calculated automatically from every published prediction, including losses. Win rate = won ÷ (won + lost);
        void and pending predictions are excluded.
        {stats.decided > 0 && ` Based on ${stats.decided} settled ${stats.decided === 1 ? "prediction" : "predictions"}.`}{" "}
        Past results don&apos;t predict future results.
      </p>
    </section>
  );
}
