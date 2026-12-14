import type { Metadata } from "next";
import { jsonLd } from "@/lib/json-ld";
import { FootballBreadcrumb } from "@/components/football/FootballBreadcrumb";
import { FeaturedPrediction } from "@/components/predictions/FeaturedPrediction";
import { PredictionCard } from "@/components/predictions/PredictionCard";
import { StatsSummary } from "@/components/predictions/StatsSummary";
import { PredictionsEmpty, SectionTitle } from "@/components/predictions/ui";
import { getAllPredictionsStrict as getAllPredictions } from "@/predictions/data";
import { TODAY_GROUPS, computeStats, dayKey, effectiveStatus, isForDay, pickFeatured } from "@/predictions/logic";
import { breadcrumbSchema, hubMetadata } from "@/predictions/page-meta";
import { SITE_URL } from "@/predictions/urls";

export const revalidate = 600;

const TITLE = "Football Predictions Today, Accumulators & Booking Codes";
const DESC =
  "Football predictions from Fena Daily: single picks and accumulators with selections, odds, kickoff times, booking codes and a transparent results record.";

export async function generateMetadata(): Promise<Metadata> {
  const all = await getAllPredictions();
  return hubMetadata({ path: "/predictions", title: TITLE, ogTitle: "Fena Daily Predictions", description: DESC, indexable: all.length > 0 });
}

export default async function PredictionsHome() {
  const all = await getAllPredictions();
  const now = new Date();
  const today = dayKey(now);

  // Only a pending pick for today or later may be featured as current.
  // Featuring any past pick presented 9 December selections as "today"
  // for days afterwards, which damages trust in the results record.
  const current = all.filter(
    (p) => effectiveStatus(p) === "pending" && dayKey(new Date(p.datePublished)) >= today
  );
  const featured = pickFeatured(current) ?? current[0] ?? null;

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
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(schema) }} />
      <FootballBreadcrumb items={[{ label: "Home", href: "/" }, { label: "Predictions" }]} />

      <header className="border-b border-rule-strong pb-5 pt-1">
        <p className="kicker">Fena Daily Predictions</p>
        <h1 className="mt-3 text-[2rem] leading-[1.08] text-white sm:text-[2.75rem]">
          Football predictions, selections &amp; booking codes
        </h1>
        <p className="dek mt-3 max-w-2xl text-[1.0625rem] sm:text-lg">
          Singles and accumulators with selections, odds and kickoff times, bookmaker booking codes when available, and a public record of every result, wins and losses.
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
            <p className="mt-4 border-y border-rule py-3 text-sm text-zinc-400">
              {featured ? "No other predictions for today yet. Recent predictions are below." : "No predictions for today yet. Recent predictions and results are below."}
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
