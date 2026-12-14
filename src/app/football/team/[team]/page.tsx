import type { Metadata } from "next";
import { jsonLd } from "@/lib/json-ld";
import { notFound } from "next/navigation";
import { getTeamPage } from "@/football/content";
import { buildBreadcrumbSchema } from "@/football/schema";
import { SITE_URL } from "@/football/config";
import { isPopularTeamSlug } from "@/football/indexation";
import { FootballBreadcrumb } from "@/components/football/FootballBreadcrumb";
import { FootballSubNav } from "@/components/football/FootballSubNav";
import { MatchCard } from "@/components/football/MatchCard";

export const revalidate = 900;
export const dynamicParams = true;
export function generateStaticParams() { return [] as { team: string }[]; }

type Params = { team: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { team: slug } = await params;
  const data = await getTeamPage(slug);
  if (!data) return { title: "Team Not Found", robots: { index: false, follow: false } };

  const title = `${data.team.name}: Fixtures and Results`;
  const description = `${data.team.name} upcoming fixtures, recent results and kickoff times in UTC.`;
  const teamUrl = `${SITE_URL}/football/team/${slug}`;

  return {
    title,
    description,
    robots: isPopularTeamSlug(slug) ? { index: true, follow: true } : { index: false, follow: true },
    alternates: { canonical: teamUrl, types: { "application/rss+xml": [{ url: "/feed.xml", title: "Fena Daily" }] } },
    openGraph: { type: "website", url: teamUrl, title, description },
    twitter: { card: "summary", title, description },
  };
}

export default async function TeamPage({ params }: { params: Promise<Params> }) {
  const { team: slug } = await params;
  const data = await getTeamPage(slug);

  if (!data) {
    notFound();
  }

  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: "Home", url: SITE_URL },
    { name: "Football", url: `${SITE_URL}/football` },
    { name: data.team.name, url: `${SITE_URL}/football/team/${slug}` },
  ]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbSchema) }} />
      <main className="text-white">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:py-10 lg:px-8 lg:py-14">
          <FootballBreadcrumb items={[{ label: "Home", href: "/" }, { label: "Football", href: "/football" }, { label: data.team.name }]} />

          <div className="border-b border-rule-strong pb-5 pt-1">
            <span className="kicker">Team</span>
            <h1 className="mt-3 text-[2rem] leading-[1.08] text-white sm:text-[2.75rem]">{data.team.name}</h1>
            <p className="dek mt-3 max-w-xl text-[1.0625rem] sm:text-lg">
              Upcoming fixtures and recent results for {data.team.name}, with kickoff times in UTC.
            </p>
          </div>

          <FootballSubNav />

          {data.upcoming.length > 0 && (
            <section className="mt-8">
              <h2 className="section-rule text-xl font-bold text-white sm:text-[1.375rem]">Upcoming Fixtures</h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {data.upcoming.map((m) => <MatchCard key={m.id} match={m} />)}
              </div>
            </section>
          )}

          {data.recent.length > 0 && (
            <section className="mt-8">
              <h2 className="section-rule text-xl font-bold text-white sm:text-[1.375rem]">Recent Results</h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {data.recent.map((m) => <MatchCard key={m.id} match={m} />)}
              </div>
            </section>
          )}

          {data.upcoming.length === 0 && data.recent.length === 0 && (
            <div className="card-fd mt-6 border-b border-rule py-12 text-center sm:py-16">
              <p className="text-3xl">⚽</p>
              <h2 className="mt-4 text-lg font-semibold text-white sm:text-xl">No fixtures found</h2>
              <p className="mx-auto mt-3 max-w-sm text-sm text-zinc-400">Check back closer to {data.team.name}&apos;s next match.</p>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
