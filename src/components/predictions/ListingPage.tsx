import Link from "next/link";
import { jsonLd } from "@/lib/json-ld";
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
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(schema) }} />
      <FootballBreadcrumb items={[{ label: "Home", href: "/" }, { label: "Predictions", href: "/predictions" }, { label: crumb }]} />
      <header className="border-b border-rule-strong pb-5 pt-1">
        <p className="kicker">{eyebrow}</p>
        <h1 className="mt-3 text-[2rem] leading-[1.08] text-white sm:text-[2.75rem]">{heading}</h1>
        <p className="dek mt-3 max-w-2xl text-[1.0625rem] sm:text-lg">{intro}</p>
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
                  className="inline-flex min-h-11 items-center rounded-[3px] border border-rule-strong bg-ink-raised px-5 text-sm font-medium text-zinc-200 shadow-fd transition-colors hover:border-gold-rule hover:text-amber-200"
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
