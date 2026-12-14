import type { Metadata } from "next";
import { jsonLd } from "@/lib/json-ld";
import { notFound } from "next/navigation";
import { getMatchesForDateSlug } from "@/football/content";
import { buildBreadcrumbSchema } from "@/football/schema";
import { SITE_URL } from "@/football/config";
import { isIndexableDateSlug, parseValidDateSlug } from "@/football/indexation";
import { FootballBreadcrumb } from "@/components/football/FootballBreadcrumb";
import { FootballSubNav } from "@/components/football/FootballSubNav";
import { MatchCard } from "@/components/football/MatchCard";

export const revalidate = 900;
export const dynamicParams = true;
export function generateStaticParams() { return [] as { date: string }[]; }

type Params = { date: string };

const DATE_SLUG_RE = /^[a-z]+-\d{1,2}-\d{4}$/;

function formatDateSlugLabel(dateSlug: string): string | null {
  const match = dateSlug.match(/^([a-z]+)-(\d{1,2})-(\d{4})$/);
  if (!match) return null;
  const month = match[1][0].toUpperCase() + match[1].slice(1);
  return `${month} ${match[2]}, ${match[3]}`;
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { date } = await params;
  const label = formatDateSlugLabel(date);
  if (!label || !parseValidDateSlug(date)) return { title: "Not Found", robots: { index: false, follow: false } };

  const title = `Football Matches on ${label}`;
  const description = `Football fixtures scheduled for ${label} in the competitions Fena Daily covers, with kickoff times in UTC.`;
  const dateUrl = `${SITE_URL}/football/date/${date}`;

  return {
    title,
    description,
    robots: isIndexableDateSlug(date) ? { index: true, follow: true } : { index: false, follow: true },
    alternates: { canonical: dateUrl, types: { "application/rss+xml": [{ url: "/feed.xml", title: "Fena Daily" }] } },
    openGraph: { type: "website", url: dateUrl, title, description },
    twitter: { card: "summary", title, description },
  };
}

export default async function DatePage({ params }: { params: Promise<Params> }) {
  const { date } = await params;
  if (!DATE_SLUG_RE.test(date)) {
    notFound();
  }

  const label = formatDateSlugLabel(date);
  if (!label || !parseValidDateSlug(date)) {
    notFound();
  }

  const matches = await getMatchesForDateSlug(date);

  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: "Home", url: SITE_URL },
    { name: "Football", url: `${SITE_URL}/football` },
    { name: label, url: `${SITE_URL}/football/date/${date}` },
  ]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbSchema) }} />
      <main className="text-white">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:py-10 lg:px-8 lg:py-14">
          <FootballBreadcrumb items={[{ label: "Home", href: "/" }, { label: "Football", href: "/football" }, { label }]} />

          <div className="border-b border-rule-strong pb-5 pt-1">
            <span className="kicker">Fixtures</span>
            <h1 className="mt-3 text-[2rem] leading-[1.08] text-white sm:text-[2.75rem]">Football on {label}</h1>
            <p className="dek mt-3 max-w-xl text-[1.0625rem] sm:text-lg">
              {matches.length > 0
                ? `${matches.length} match${matches.length === 1 ? "" : "es"} scheduled for ${label}.`
                : `No fixtures found for ${label} in the competitions we cover.`}
            </p>
          </div>

          <FootballSubNav />

          {matches.length > 0 ? (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {matches.map((m) => <MatchCard key={m.id} match={m} />)}
            </div>
          ) : (
            <div className="card-fd mt-6 border-b border-rule py-12 text-center sm:py-16">
              <p className="text-3xl">⚽</p>
              <h2 className="mt-4 text-lg font-semibold text-white sm:text-xl">No matches found</h2>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
