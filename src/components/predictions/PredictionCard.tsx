import Link from "next/link";
import Image from "next/image";
import type { Prediction } from "@/predictions/types";
import {
  effectiveStatus,
  formatDay,
  matchDate,
  matchupLabel,
  selectionCountLabel,
  shareText,
  totalOdds,
  typeLabel,
} from "@/predictions/logic";
import { predictionUrl } from "@/predictions/urls";
import { PredictionShare } from "./PredictionShare";
import { OutcomeBadge, TypePill, predictionHref } from "./ui";
import { displayExcerpt } from "@/components/story-utils";

/**
 * Listing card. Only the title is a link (plus an explicit "View" link), so
 * the Share control can sit inside the card without nesting interactive
 * elements inside an <a>.
 */
export function PredictionCard({ prediction: p, showImage = true, headingLevel = 3 }: { prediction: Prediction; showImage?: boolean; headingLevel?: 2 | 3 }) {
  const status = effectiveStatus(p);
  const odds = totalOdds(p);
  const href = predictionHref(p);
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const preview = p.selections.slice(0, 3);
  const more = p.selections.length - preview.length;

  return (
    <article className="card-fd group flex h-full flex-col">
      {showImage && (p.image ? (
        <Link href={href} tabIndex={-1} aria-hidden className="relative mt-4 block aspect-[1200/630] w-full overflow-hidden rounded-[2px] bg-zinc-900">
          <Image src={p.image} alt="" fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-contain transition-[filter] duration-300 group-hover:brightness-105" />
        </Link>
      ) : (
        <Link href={href} tabIndex={-1} aria-hidden className="mt-4 flex aspect-[1200/630] w-full flex-col items-start justify-end gap-1 rounded-[2px] bg-zinc-900 p-4">
          <span className="kicker">Fena Daily</span>
          <span className="font-serif text-xl font-semibold leading-tight text-white">Football Predictions</span>
        </Link>
      ))}
      <div className="flex flex-1 flex-col py-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TypePill label={typeLabel(p)} />
          <OutcomeBadge status={status} />
        </div>

        <Heading className="mt-3 text-base font-bold leading-snug text-white sm:text-lg">
          <Link href={href} className="decoration-amber-400 decoration-2 underline-offset-4 hover:underline">
            {p.title}
          </Link>
        </Heading>

        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500">
          <time dateTime={matchDate(p)}>{formatDay(matchDate(p), { weekday: true })}</time>
          {p.selections.length > 0 && (
            <>
              <span aria-hidden>·</span>
              <span>{selectionCountLabel(p.selections.length)}</span>
            </>
          )}
          {odds && p.selections.length > 1 && (
            <>
              <span aria-hidden>·</span>
              <span className="tabular-nums text-amber-200">{odds.value.toFixed(2)} odds</span>
            </>
          )}
          {p.booking?.code && (
            <>
              <span aria-hidden>·</span>
              <span className="text-zinc-300">Booking code</span>
            </>
          )}
        </p>

        {p.excerpt && <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-zinc-400">{displayExcerpt(p.excerpt)}</p>}

        {preview.length > 0 && (
          <ul className="mt-3 space-y-1.5 border-t border-rule pt-3" aria-label="Selections">
            {preview.map((s, i) => (
              <li key={i} className="flex items-baseline justify-between gap-3 text-xs">
                <span className="min-w-0 truncate text-zinc-300">{matchupLabel(s) || s.pick}</span>
                <span className="flex min-w-0 items-baseline justify-end gap-1.5 text-right font-medium text-white">
                  <span className="min-w-0 truncate">{s.pick}</span>
                  {s.odds !== null && <span className="shrink-0 tabular-nums text-amber-200">{s.odds.toFixed(2)}</span>}
                </span>
              </li>
            ))}
            {more > 0 && <li className="text-xs text-zinc-500">+ {more} more</li>}
          </ul>
        )}

        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <Link
            href={href}
            className="inline-flex min-h-10 items-center text-sm font-semibold text-amber-300 transition-colors hover:text-amber-200"
            aria-label={`View prediction: ${p.title}`}
          >
            View prediction →
          </Link>
          <PredictionShare variant="compact" url={predictionUrl(p.slug)} title={p.title} text={shareText(p)} slug={p.slug} />
        </div>
      </div>
    </article>
  );
}
