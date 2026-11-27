import Link from "next/link";
import type { Selection } from "@/predictions/types";
import { formatKickoff, matchupLabel } from "@/predictions/logic";
import { OutcomeBadge, TeamMark } from "./ui";

/**
 * One match within a prediction. The essentials (fixture, market, pick,
 * odds, result) are always visible; secondary details sit in a native
 * <details> disclosure so the card stays compact on phones with zero JS.
 */
export function SelectionCard({ selection: s, index, matchHref }: { selection: Selection; index: number; matchHref?: string | null }) {
  const label = matchupLabel(s);
  const hasDetails = Boolean(s.kickoff || s.competition || matchHref);
  return (
    <li className="rounded-2xl border border-white/10 bg-zinc-950/80 p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 truncate text-[11px] font-semibold uppercase tracking-wide text-amber-300">
          <span className="text-zinc-500">#{index + 1}</span>
          {s.competition && <span className="ml-2">{s.competition}</span>}
        </p>
        <OutcomeBadge status={s.status} />
      </div>

      <div className="mt-3 space-y-2">
        {s.home && (
          <div className="flex items-center gap-2.5">
            <TeamMark name={s.home} />
            <span className="min-w-0 truncate text-sm font-semibold text-white sm:text-base">{s.home}</span>
          </div>
        )}
        {s.away && (
          <div className="flex items-center gap-2.5">
            <TeamMark name={s.away} />
            <span className="min-w-0 truncate text-sm font-semibold text-white sm:text-base">{s.away}</span>
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-3 rounded-xl bg-white/[0.03] px-3.5 py-3 ring-1 ring-white/[0.06]">
        <div className="min-w-0">
          {s.market && <p className="text-[11px] uppercase tracking-wide text-zinc-500">{s.market}</p>}
          <p className="text-sm font-bold text-white sm:text-base">{s.pick || "—"}</p>
        </div>
        <div className="flex items-end gap-4 text-right">
          {s.result && (
            <div>
              <p className="text-[11px] uppercase tracking-wide text-zinc-500">Result</p>
              <p className="font-mono text-sm font-bold text-white">{s.result}</p>
            </div>
          )}
          {s.odds !== null && (
            <div>
              <p className="text-[11px] uppercase tracking-wide text-zinc-500">Odds</p>
              <p className="font-mono text-sm font-bold text-amber-200">{s.odds.toFixed(2)}</p>
            </div>
          )}
        </div>
      </div>

      {hasDetails && (
        <details className="group mt-3">
          <summary className="flex min-h-9 cursor-pointer list-none items-center gap-1.5 text-xs font-medium text-zinc-400 transition-colors hover:text-zinc-200 [&::-webkit-details-marker]:hidden">
            <span className="transition-transform group-open:rotate-90" aria-hidden>›</span>
            Match details<span className="sr-only">: {label}</span>
          </summary>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-xs">
            {s.kickoff && (
              <>
                <dt className="text-zinc-500">Kickoff</dt>
                <dd className="text-zinc-200">
                  <time dateTime={s.kickoff}>{formatKickoff(s.kickoff)}</time>
                </dd>
              </>
            )}
            {s.competition && (
              <>
                <dt className="text-zinc-500">Competition</dt>
                <dd className="text-zinc-200">{s.competition}</dd>
              </>
            )}
            {matchHref && (
              <>
                <dt className="text-zinc-500">Match centre</dt>
                <dd>
                  <Link href={matchHref} className="text-amber-300 transition-colors hover:text-amber-200">
                    {label} — live score &amp; stats →
                  </Link>
                </dd>
              </>
            )}
          </dl>
        </details>
      )}
    </li>
  );
}
