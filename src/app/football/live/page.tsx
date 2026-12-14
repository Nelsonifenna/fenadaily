import type { Metadata } from "next";
import { jsonLd } from "@/lib/json-ld";
import { getLiveMatches } from "@/football/content";
import { buildBreadcrumbSchema } from "@/football/schema";
import { SITE_URL } from "@/football/config";
import { FootballBreadcrumb } from "@/components/football/FootballBreadcrumb";
import { FootballSubNav } from "@/components/football/FootballSubNav";
import { MatchCard } from "@/components/football/MatchCard";
import Link from "next/link";

export const revalidate = 60;

const DESC = "Football matches in progress right now in the competitions Fena Daily covers, with scores and match centres. Scores can be delayed by the data provider.";

export const metadata: Metadata = {
  title: "Live Football Scores Right Now",
  description: DESC,
  alternates: { canonical: `${SITE_URL}/football/live`, types: { "application/rss+xml": [{ url: "/feed.xml", title: "Fena Daily" }] } },
  openGraph: {
    type: "website",
    url: `${SITE_URL}/football/live`,
    title: "Live Football Scores Right Now | Fena Daily",
    description: DESC,
    images: [{ url: `/api/og?title=Live+Football&type=category`, width: 1200, height: 630, alt: "Live Football" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Live Football Scores Right Now | Fena Daily",
    description: DESC,
    images: [`/api/og?title=Live+Football&type=category`],
  },
};

export default async function LiveFootballPage() {
  const live = await getLiveMatches();

  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: "Home", url: SITE_URL },
    { name: "Football", url: `${SITE_URL}/football` },
    { name: "Live", url: `${SITE_URL}/football/live` },
  ]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbSchema) }} />
      <main className="text-white">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:py-10 lg:px-8 lg:py-14">
          <FootballBreadcrumb items={[{ label: "Home", href: "/" }, { label: "Football", href: "/football" }, { label: "Live" }]} />

          <div className="border-b border-rule-strong pb-5 pt-1">
            <span className="kicker">Right Now</span>
            <h1 className="mt-3 text-[2rem] leading-[1.08] text-white sm:text-[2.75rem]">Live Football Scores</h1>
            <p className="dek mt-3 max-w-xl text-[1.0625rem] sm:text-lg">
              {live.length > 0
                ? `${live.length} match${live.length === 1 ? "" : "es"} in progress right now.`
                : "No matches are being played at this exact moment, check today's full schedule below."}
            </p>
          </div>

          <FootballSubNav />

          {live.length > 0 ? (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {live.map((m) => <MatchCard key={m.id} match={m} />)}
            </div>
          ) : (
            <div className="card-fd mt-6 border-b border-rule py-12 text-center sm:py-16">
              <p className="text-3xl">⚽</p>
              <h2 className="mt-4 text-lg font-semibold text-white sm:text-xl">Nothing kicking off this second</h2>
              <p className="mx-auto mt-3 max-w-sm text-sm text-zinc-400">
                This page refreshes as the data provider reports matches in progress. Scores can be delayed.
              </p>
              <Link
                href="/football/today"
                className="mt-8 inline-flex rounded-full bg-amber-400 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-[#f59e0b] transition-colors"
              >
                See today&apos;s fixtures →
              </Link>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
