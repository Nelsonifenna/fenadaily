import Link from "next/link";
import type { Prediction } from "@/predictions/types";
import {
  codeStatus,
  effectiveStatus,
  formatDay,
  isCodeCopyable,
  matchDate,
  matchupLabel,
  selectionCountLabel,
  shareText,
  totalOdds,
  typeLabel,
} from "@/predictions/logic";
import { predictionUrl } from "@/predictions/urls";
import { PredictionShare } from "./PredictionShare";
import { CopyCodeButton } from "./CopyCodeButton";
import { OutcomeBadge, TypePill, predictionHref } from "./ui";

export function FeaturedPrediction({ prediction: p, now }: { prediction: Prediction; now: Date }) {
  const status = effectiveStatus(p);
  const odds = totalOdds(p);
  const code = codeStatus(p, now);
  const href = predictionHref(p);

  return (
    <article className="overflow-hidden rounded-2xl border border-amber-400/20 bg-zinc-950/85 shadow-2xl shadow-black/40 sm:rounded-[28px]">
      <div className="grid gap-0 lg:grid-cols-[1.35fr_1fr]">
        <div className="p-5 sm:p-7 md:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.35em] text-amber-400">Featured</span>
            <TypePill label={typeLabel(p)} />
            <OutcomeBadge status={status} />
          </div>
          <h2 className="mt-4 text-2xl font-bold leading-tight tracking-tight text-white sm:text-3xl">
            <Link href={href} className="transition-colors hover:text-amber-200">{p.title}</Link>
          </h2>

          <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-zinc-500">Date</dt>
              <dd className="font-medium text-zinc-100"><time dateTime={matchDate(p)}>{formatDay(matchDate(p), { weekday: true })}</time></dd>
            </div>
            {p.selections.length > 0 && (
              <div>
                <dt className="text-[11px] uppercase tracking-wide text-zinc-500">Matches</dt>
                <dd className="font-medium text-zinc-100">{selectionCountLabel(p.selections.length)}</dd>
              </div>
            )}
            {odds && (
              <div>
                <dt className="text-[11px] uppercase tracking-wide text-zinc-500">{odds.source === "calculated" ? "Total odds (calc.)" : "Odds"}</dt>
                <dd className="font-mono font-bold text-amber-200">{odds.value.toFixed(2)}</dd>
              </div>
            )}
            {p.booking?.bookmaker && (
              <div>
                <dt className="text-[11px] uppercase tracking-wide text-zinc-500">Bookmaker</dt>
                <dd className="font-medium text-zinc-100">{p.booking.bookmaker}</dd>
              </div>
            )}
          </dl>

          {p.excerpt && <p className="mt-4 text-sm leading-relaxed text-zinc-300 sm:text-base">{p.excerpt}</p>}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href={href}
              className="inline-flex min-h-11 items-center rounded-full bg-amber-400 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-300"
            >
              View full prediction
            </Link>
            <PredictionShare variant="compact" url={predictionUrl(p.slug)} title={p.title} text={shareText(p)} slug={p.slug} />
          </div>
        </div>

        <div className="border-t border-white/10 bg-white/[0.02] p-5 sm:p-7 lg:border-l lg:border-t-0">
          {p.selections.length > 0 ? (
            <ul className="space-y-2.5" aria-label="Selections">
              {p.selections.slice(0, 5).map((s, i) => (
                <li key={i} className="flex items-center justify-between gap-3 rounded-xl bg-zinc-950/70 px-3.5 py-2.5 ring-1 ring-white/[0.06]">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">{matchupLabel(s) || s.pick}</p>
                    <p className="truncate text-xs text-zinc-400">{s.market ? `${s.market}: ` : ""}<span className="text-zinc-200">{s.pick}</span></p>
                  </div>
                  {s.odds !== null && <span className="shrink-0 font-mono text-sm font-bold text-amber-200">{s.odds.toFixed(2)}</span>}
                </li>
              ))}
              {p.selections.length > 5 && (
                <li className="text-xs text-zinc-500">
                  + {p.selections.length - 5} more on the <Link href={href} className="text-amber-300 hover:text-amber-200">full prediction</Link>
                </li>
              )}
            </ul>
          ) : (
            <p className="text-sm text-zinc-400">Full analysis on the prediction page.</p>
          )}

          {p.booking?.code && isCodeCopyable(code) && (
            <div className="mt-5 rounded-xl border border-amber-400/25 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-amber-300">
                {p.booking.bookmaker ? `${p.booking.bookmaker} code` : "Booking code"}
              </p>
              <p className="mt-2 select-all break-all font-mono text-2xl font-bold tracking-[0.12em] text-white">{p.booking.code}</p>
              <div className="mt-3">
                <CopyCodeButton code={p.booking.code} bookmaker={p.booking.bookmaker} slug={p.slug} />
              </div>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
