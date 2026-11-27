import Link from "next/link";
import { FootballBreadcrumb } from "@/components/football/FootballBreadcrumb";
import type { Prediction } from "@/predictions/types";
import { breadcrumbSchema } from "@/predictions/page-meta";
import { PredictionCard } from "./PredictionCard";
import { PredictionsEmpty } from "./ui";

const LIMIT = 30;

/** Shared shell for the Singles / Accumulators hubs. */
export function ListingPage({
  path,
  crumb,
  eyebrow,
  heading,
  intro,
  items,
  archiveType,
  emptyTitle,
}: {
  path: string;
  crumb: string;
  eyebrow: string;
  heading: string;
  intro: string;
  items: Prediction[];
  archiveType: string;
  emptyTitle: string;
}) {
  const schema = breadcrumbSchema([
    { name: "Home", path: "" },
    { name: "Predictions", path: "/predictions" },
    { name: crumb, path },
  ]);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <FootballBreadcrumb items={[{ label: "Home", href: "/" }, { label: "Predictions", href: "/predictions" }, { label: crumb }]} />
      <header className="rounded-2xl border border-white/10 bg-zinc-950/80 px-5 py-8 sm:rounded-[28px] sm:px-8 sm:py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.4em] text-amber-400">{eyebrow}</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">{heading}</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-zinc-400 sm:text-base">{intro}</p>
      </header>

      <div className="mt-8">
        {items.length === 0 ? (
          <PredictionsEmpty title={emptyTitle} body="Check back soon, or see all of today's predictions." />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {items.slice(0, LIMIT).map((p) => (
                <PredictionCard key={p.slug} prediction={p} headingLevel={2} />
              ))}
            </div>
            {items.length > LIMIT && (
              <p className="mt-6 text-center">
                <Link
                  href={`/predictions/archive?type=${archiveType}`}
                  className="inline-flex min-h-11 items-center rounded-full border border-white/15 px-5 text-sm font-medium text-zinc-200 transition-colors hover:border-amber-400/40 hover:text-amber-200"
                >
                  See older {crumb.toLowerCase()} in the archive →
                </Link>
              </p>
            )}
          </>
        )}
      </div>
    </>
  );
}
