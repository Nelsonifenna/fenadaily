import type { Metadata } from "next";
import { FootballBreadcrumb } from "@/components/football/FootballBreadcrumb";
import { FeaturedPrediction } from "@/components/predictions/FeaturedPrediction";
import { PredictionCard } from "@/components/predictions/PredictionCard";
import { StatsSummary } from "@/components/predictions/StatsSummary";
import { PredictionsEmpty, SectionTitle } from "@/components/predictions/ui";
import { getAllPredictions } from "@/predictions/data";
import { TODAY_GROUPS, computeStats, dayKey, effectiveStatus, isForDay, pickFeatured } from "@/predictions/logic";
import { breadcrumbSchema, hubMetadata } from "@/predictions/page-meta";
import { SITE_URL } from "@/predictions/urls";

export const revalidate = 600;

const TITLE = "Football Predictions Today, Accumulators & Booking Codes";
const DESC =
  "Today's football predictions from Fena Daily: single picks, accumulators, goals and BTTS selections with match analysis, booking codes and a transparent results record.";

export async function generateMetadata(): Promise<Metadata> {
  const all = await getAllPredictions();
  return hubMetadata({ path: "/predictions", title: TITLE, ogTitle: "Fena Daily Predictions", description: DESC, indexable: all.length > 0 });
}

export default async function PredictionsHome() {
  const all = await getAllPredictions();
  const now = new Date();
  const today = dayKey(now);

  const featured =
    pickFeatured(all.filter((p) => effectiveStatus(p) === "pending")) ??
    pickFeatured(all) ??
    all.find((p) => effectiveStatus(p) === "pending") ??
    null;

  const todays = all.filter((p) => p.slug !== featured?.slug && isForDay(p, today));
  const groups = TODAY_GROUPS.map((g) => ({ ...g, items: todays.filter((p) => p.type === g.type) })).filter((g) => g.items.length > 0);
  const shown = new Set([featured?.slug, ...todays.map((p) => p.slug)]);
  const recent = all.filter((p) => !shown.has(p.slug)).slice(0, 9);
  const stats = computeStats(all);

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${SITE_URL}/predictions#page`,
        url: `${SITE_URL}/predictions`,
        name: "Fena Daily Predictions",
        description: DESC,
        isPartOf: { "@id": `${SITE_URL}/#website` },
        publisher: { "@id": `${SITE_URL}/#organization` },
        inLanguage: "en-US",
      },
      breadcrumbSchema([
        { name: "Home", path: "" },
        { name: "Predictions", path: "/predictions" },
      ]),
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <FootballBreadcrumb items={[{ label: "Home", href: "/" }, { label: "Predictions" }]} />

      <header className="rounded-2xl border border-white/10 bg-zinc-950/80 px-5 py-8 shadow-2xl shadow-black/30 sm:rounded-[28px] sm:px-8 sm:py-10 md:px-12">
        <p className="text-xs font-semibold uppercase tracking-[0.4em] text-amber-400">Fena Daily Predictions</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl md:text-5xl">
          Football predictions, match analysis &amp; daily picks
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-zinc-400 sm:text-base">
          Today&apos;s singles and accumulators with the reasoning behind every selection, bookmaker booking codes when
          available, and a public record of every result — wins and losses.
        </p>
      </header>

      {all.length === 0 ? (
        <div className="mt-8">
          <PredictionsEmpty
            title="No predictions published yet"
            body="Today's picks will appear here as soon as they're published. In the meantime, follow live scores and fixtures in the football section."
          />
        </div>
      ) : (
        <>
          {featured && (
            <section aria-label="Featured prediction" className="mt-8">
              <FeaturedPrediction prediction={featured} now={now} />
            </section>
          )}

          {groups.length > 0 ? (
            groups.map((g) => (
              <section key={g.type} className="mt-10" aria-labelledby={`today-${g.type}`}>
                <div id={`today-${g.type}`}>
                  <SectionTitle eyebrow="Today" title={g.heading} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {g.items.map((p) => (
                    <PredictionCard key={p.slug} prediction={p} />
                  ))}
                </div>
              </section>
            ))
          ) : (
            <p className="mt-8 rounded-2xl border border-white/10 bg-zinc-950/60 px-5 py-4 text-sm text-zinc-400">
              No other predictions for today yet{featured ? " — see the featured pick above" : ""}. Recent predictions are below.
            </p>
          )}

          {recent.length > 0 && (
            <section className="mt-10">
              <SectionTitle eyebrow="Latest" title="Recent predictions" href="/predictions/archive" hrefLabel="Archive" />
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {recent.map((p) => (
                  <PredictionCard key={p.slug} prediction={p} />
                ))}
              </div>
            </section>
          )}

          <div className="mt-10">
            <StatsSummary stats={stats} />
          </div>
        </>
      )}
    </>
  );
}
