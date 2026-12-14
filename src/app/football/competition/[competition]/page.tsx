import type { Metadata } from "next";
import { jsonLd } from "@/lib/json-ld";
import { notFound } from "next/navigation";
import { getCompetitionPage, getStandingsForCompetition } from "@/football/content";
import { getCompetitionBySlug } from "@/football/competitions";
import { buildBreadcrumbSchema } from "@/football/schema";
import { SITE_URL } from "@/football/config";
import { FootballBreadcrumb } from "@/components/football/FootballBreadcrumb";
import { FootballSubNav } from "@/components/football/FootballSubNav";
import { MatchCard } from "@/components/football/MatchCard";
import { StandingsTable } from "@/components/football/StandingsTable";

export const revalidate = 900;
export const dynamicParams = true;
// Empty params: prerendering every competition at build burns the free
// provider quota (standings + fixtures per league) and can cache empty
// pages. On-demand ISR fills each competition on first request instead.
export function generateStaticParams() {
  return [] as { competition: string }[];
}

type Params = { competition: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { competition: slug } = await params;
  const comp = getCompetitionBySlug(slug);
  if (!comp) return { title: "Competition Not Found", robots: { index: false, follow: false } };

  const title = `${comp.name}: Fixtures, Results and Standings`;
  const description = `${comp.name} upcoming fixtures, kickoff times in UTC, scores and the current standings table.`;
  const compUrl = `${SITE_URL}/football/competition/${slug}`;

  return {
    title,
    description,
    alternates: { canonical: compUrl, types: { "application/rss+xml": [{ url: "/feed.xml", title: "Fena Daily" }] } },
    openGraph: {
      type: "website",
      url: compUrl,
      title,
      description,
      images: [{ url: `/api/og?title=${encodeURIComponent(comp.name)}&type=category`, width: 1200, height: 630, alt: comp.name }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [`/api/og?title=${encodeURIComponent(comp.name)}&type=category`],
    },
  };
}

export default async function CompetitionPage({ params }: { params: Promise<Params> }) {
  const { competition: slug } = await params;
  const comp = getCompetitionBySlug(slug);
  if (!comp) {
    notFound();
  }

  const [matchesData, standingsData] = await Promise.all([
    getCompetitionPage(slug),
    getStandingsForCompetition(slug),
  ]);

  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: "Home", url: SITE_URL },
    { name: "Football", url: `${SITE_URL}/football` },
    { name: comp.name, url: `${SITE_URL}/football/competition/${slug}` },
  ]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbSchema) }} />
      <main className="text-white">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:py-10 lg:px-8 lg:py-14">
          <FootballBreadcrumb items={[{ label: "Home", href: "/" }, { label: "Football", href: "/football" }, { label: comp.name }]} />

          <div className="border-b border-rule-strong pb-5 pt-1">
            <span className="kicker">{comp.country}</span>
            <h1 className="mt-3 text-[2rem] leading-[1.08] text-white sm:text-[2.75rem]">{comp.name}</h1>
            <p className="dek mt-3 max-w-xl text-[1.0625rem] sm:text-lg">
              Upcoming fixtures and the current {comp.name} table, with kickoff times in UTC.
            </p>
          </div>

          <FootballSubNav />

          <div className="mt-8 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
            <section>
              <h2 className="section-rule text-xl font-bold text-white sm:text-[1.375rem]">Upcoming Fixtures</h2>
              {matchesData && matchesData.matches.length > 0 ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {matchesData.matches.map((m) => <MatchCard key={m.id} match={m} />)}
                </div>
              ) : (
                <div className="py-10 text-center">
                  <p className="text-sm text-zinc-400">No upcoming fixtures found right now, check back soon.</p>
                </div>
              )}
            </section>

            <section>
              <h2 className="section-rule text-xl font-bold text-white sm:text-[1.375rem]">Table</h2>
              {standingsData && standingsData.rows.length > 0 ? (
                <div className="py-5">
                  <StandingsTable rows={standingsData.rows} />
                </div>
              ) : (
                <div className="py-10 text-center">
                  <p className="text-sm text-zinc-400">Standings aren&apos;t available yet.</p>
                </div>
              )}
            </section>
          </div>
        </div>
      </main>
    </>
  );
}
