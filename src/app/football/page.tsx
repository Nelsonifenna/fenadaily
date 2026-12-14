import type { Metadata } from "next";
import { jsonLd } from "@/lib/json-ld";
import { getTodayMatches, getLiveMatches, getUpcomingMatches } from "@/football/content";
import { buildBreadcrumbSchema } from "@/football/schema";
import { SITE_URL } from "@/football/config";
import { COMPETITIONS } from "@/football/competitions";
import { FootballBreadcrumb } from "@/components/football/FootballBreadcrumb";
import { FootballSubNav } from "@/components/football/FootballSubNav";
import { MatchCard } from "@/components/football/MatchCard";
import Link from "next/link";
import { PredictionsStrip } from "@/components/predictions/PredictionsStrip";

export const revalidate = 300;

const DESC =
  "Live football scores, today's fixtures, kickoff times, standings, and where to watch every major match, Premier League, Champions League, La Liga, and more.";

export const metadata: Metadata = {
  title: "Football: Live Scores, Fixtures & Where to Watch",
  description: DESC,
  alternates: { canonical: `${SITE_URL}/football`, types: { "application/rss+xml": [{ url: "/feed.xml", title: "Fena Daily" }] } },
  openGraph: {
    type: "website",
    url: `${SITE_URL}/football`,
    title: "Football: Live Scores, Fixtures & Where to Watch | Fena Daily",
    description: DESC,
    images: [{ url: `/api/og?title=Football&type=category`, width: 1200, height: 630, alt: "Football" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Football: Live Scores, Fixtures & Where to Watch | Fena Daily",
    description: DESC,
    images: [`/api/og?title=Football&type=category`],
  },
};

export default async function FootballHomePage() {
  const [live, today, upcoming] = await Promise.all([
    getLiveMatches(),
    getTodayMatches(),
    getUpcomingMatches(7),
  ]);

  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: "Home", url: SITE_URL },
    { name: "Football", url: `${SITE_URL}/football` },
  ]);

  const configured = live.length > 0 || today.length > 0 || upcoming.length > 0;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbSchema) }} />
      <main className="text-white">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:py-10 lg:px-8 lg:py-14">
          <FootballBreadcrumb items={[{ label: "Home", href: "/" }, { label: "Football" }]} />

          <div className="border-b border-rule-strong pb-5 pt-1">
            <span className="kicker">Live Football</span>
            <h1 className="mt-3 text-[2rem] leading-[1.08] text-white sm:text-[2.75rem]">
              Football: Live Scores, Fixtures &amp; Where to Watch
            </h1>
            <p className="dek mt-3 max-w-2xl text-[1.0625rem] sm:text-lg">
              Kickoff times, live scores, standings, head-to-head records and streaming links for the Premier
              League, Champions League, La Liga, Serie A, Bundesliga, Ligue 1 and more, updated automatically
              as fixtures are confirmed.
            </p>
          </div>

          <FootballSubNav />

          {!configured && (
            <div className="card-fd border-b border-rule py-12 text-center sm:py-16">
              <p className="text-3xl">⚽</p>
              <h2 className="mt-4 text-lg font-semibold text-white sm:text-xl">Football data connecting…</h2>
              <p className="mx-auto mt-3 max-w-sm text-sm text-zinc-400">
                Live fixtures will appear here as soon as a football data provider is configured.
              </p>
            </div>
          )}

          {live.length > 0 && (
            <section className="mt-8">
              <h2 className="mb-5 flex items-center gap-2 border-t-[3px] border-gold-rule pt-2.5 text-xl font-bold text-white sm:text-[1.375rem]">
                <span className="h-2 w-2 animate-pulse rounded-full bg-red-400" /> Live Now
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {live.map((m) => <MatchCard key={m.id} match={m} />)}
              </div>
            </section>
          )}

          {today.length > 0 && (
            <section className="mt-8">
              <h2 className="section-rule text-xl font-bold text-white sm:text-[1.375rem]">Today&apos;s Matches</h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {today.slice(0, 9).map((m) => <MatchCard key={m.id} match={m} />)}
              </div>
            </section>
          )}

          {upcoming.length > 0 && (
            <section className="mt-8">
              <h2 className="section-rule text-xl font-bold text-white sm:text-[1.375rem]">This Week&apos;s Fixtures</h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {upcoming.slice(0, 9).map((m) => <MatchCard key={m.id} match={m} />)}
              </div>
            </section>
          )}

          <div className="mt-10 empty:hidden">
            <PredictionsStrip eyebrow="Predictions" title="Latest match predictions" />
          </div>

          <section className="mt-8">
            <h2 className="section-rule text-xl font-bold text-white sm:text-[1.375rem]">Competitions</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {COMPETITIONS.map((c) => (
                <Link
                  key={c.slug}
                  href={`/football/competition/${c.slug}`}
                  className="card-fd group block self-start py-4"
                >
                  <p className="text-sm font-semibold text-white group-hover:underline group-hover:underline-offset-4">{c.name}</p>
                  <p className="mt-1 text-[11px] font-medium uppercase tracking-wider text-zinc-500">{c.country}</p>
                </Link>
              ))}
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
