import Link from "next/link";
import { jsonLd } from "@/lib/json-ld";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getMatchBySlug, getCompetitionPage } from "@/football/content";
import { generateMatchPreview, generateFAQs } from "@/football/generate";
import { buildSportsEventSchema, buildBreadcrumbSchema, buildFAQSchema } from "@/football/schema";
import { SITE_URL } from "@/football/config";
import { isIndexableMatch } from "@/football/indexation";
import { FootballBreadcrumb } from "@/components/football/FootballBreadcrumb";
import { MatchStatusBadge } from "@/components/football/MatchStatusBadge";
import { WatchLiveButton } from "@/components/football/WatchLiveButton";
import { StandingsTable } from "@/components/football/StandingsTable";
import { H2HList } from "@/components/football/H2HList";
import { MatchFAQ } from "@/components/football/MatchFAQ";
import { MatchCard } from "@/components/football/MatchCard";
import { getPostsByCategory } from "@/lib/wordpress";
import { broadcasterGuide, kickoffTimes } from "@/football/broadcasters";

export const revalidate = 300;
export const dynamicParams = true;
export function generateStaticParams() { return [] as { match: string }[]; }

type Params = { match: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { match: slug } = await params;
  const match = await getMatchBySlug(slug);

  if (!match) {
    return { title: "Match Not Found", robots: { index: false, follow: false } };
  }

  const indexable = isIndexableMatch(match);
  const title =
    match.status === "finished"
      ? `${match.homeTeam.name} vs ${match.awayTeam.name}: Result, Score and Match Centre`
      : match.status === "live" || match.status === "paused"
        ? `${match.homeTeam.name} vs ${match.awayTeam.name}: Live Score and Match Centre`
        : `${match.homeTeam.name} vs ${match.awayTeam.name}: Where to Watch Live, Kickoff Time and TV Guide`;
  const description = match.status === "finished"
    ? `${match.homeTeam.name} vs ${match.awayTeam.name} result and score in the ${match.competition.name}, with match details and standings where available.`
    : `Where to watch ${match.homeTeam.name} vs ${match.awayTeam.name} live in the ${match.competition.name}: TV channel and streaming guidance for Nigeria, the UK, the US and India, plus kickoff times. Fena Daily does not stream the match.`;
  const matchUrl = `${SITE_URL}/football/watch/${slug}`;

  return {
    title,
    description,
    robots: indexable ? { index: true, follow: true } : { index: false, follow: true },
    alternates: { canonical: matchUrl, types: { "application/rss+xml": [{ url: "/feed.xml", title: "Fena Daily" }] } },
    openGraph: {
      type: "website",
      url: matchUrl,
      title,
      description,
      images: [{ url: `/api/og?title=${encodeURIComponent(`${match.homeTeam.name} vs ${match.awayTeam.name}`)}&category=${encodeURIComponent(match.competition.name)}&type=article`, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [`/api/og?title=${encodeURIComponent(`${match.homeTeam.name} vs ${match.awayTeam.name}`)}&category=${encodeURIComponent(match.competition.name)}&type=article`],
    },
  };
}

export default async function MatchPage({ params }: { params: Promise<Params> }) {
  const { match: slug } = await params;
  const match = await getMatchBySlug(slug);

  if (!match) {
    notFound();
  }

  const matchUrl = `${SITE_URL}/football/watch/${slug}`;
  const preview = generateMatchPreview(match);
  const faqs = generateFAQs(match);

  const [competitionData, relatedArticles] = await Promise.all([
    getCompetitionPage(match.competition.slug),
    getPostsByCategory("football", 3).catch(() => []),
  ]);

  const relatedMatches = (competitionData?.matches ?? [])
    .filter((m) => m.id !== match.id && isIndexableMatch(m))
    .slice(0, 4);

  const kickoffDate = new Date(match.kickoff);
  const dateLabel = kickoffDate.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const timeLabel = `${kickoffDate.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC`;

  const pageSchema = {
    "@context": "https://schema.org",
    "@graph": [
      buildSportsEventSchema(match, matchUrl),
      buildBreadcrumbSchema([
        { name: "Home", url: SITE_URL },
        { name: "Football", url: `${SITE_URL}/football` },
        { name: match.competition.name, url: `${SITE_URL}/football/competition/${match.competition.slug}` },
        { name: `${match.homeTeam.name} vs ${match.awayTeam.name}`, url: matchUrl },
      ]),
      buildFAQSchema(faqs),
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(pageSchema) }} />
      <main className="text-white">
        <div className="mx-auto max-w-4xl px-4 py-6 sm:py-10 lg:px-8">
          <FootballBreadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Football", href: "/football" },
              { label: match.competition.name, href: `/football/competition/${match.competition.slug}` },
              { label: `${match.homeTeam.name} vs ${match.awayTeam.name}` },
            ]}
          />

          <div className="card-fd pt-6 sm:pt-8">
            <div className="flex flex-wrap items-center gap-3">
              <span className="pill">
                {match.competition.name}
              </span>
              <MatchStatusBadge status={match.status} minute={match.minute} />
            </div>

            <h1 className="mt-4 text-2xl font-bold leading-[1.15] tracking-tight text-white sm:text-3xl md:text-4xl">
              {match.homeTeam.name} vs {match.awayTeam.name}
            </h1>
            <p className="mt-2 text-sm text-zinc-400 sm:text-base">
              {dateLabel} · Kickoff {timeLabel}
              {match.venue?.name ? ` · ${match.venue.name}${match.venue.city ? `, ${match.venue.city}` : ""}` : ""}
            </p>

            {(match.score.home !== null || match.status !== "scheduled") && (
              <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-y border-rule px-4 py-6 text-center">
                <span className="text-lg font-semibold text-white sm:text-xl">{match.homeTeam.name}</span>
                <span className="text-3xl font-black tabular-nums text-white sm:text-4xl">
                  {match.score.home ?? "-"} : {match.score.away ?? "-"}
                </span>
                <span className="text-lg font-semibold text-white sm:text-xl">{match.awayTeam.name}</span>
              </div>
            )}

            {match.watchLiveUrl.startsWith("http") && (
              <div className="mt-6">
                <WatchLiveButton href={match.watchLiveUrl} />
              </div>
            )}

            {/* Where to watch: honest guidance, Fena Daily does not stream */}
            {match.status !== "finished" && (
              <div className="mt-8 border-t border-rule pt-6">
                <h2 className="text-lg font-bold text-white sm:text-xl">Where to watch {match.homeTeam.name} vs {match.awayTeam.name} live</h2>
                <p className="mt-3 text-sm leading-relaxed text-zinc-300">
                  Fena Daily does not stream this match and does not link to unofficial streams. Broadcast rights vary by country and the channel assigned to a match can change, so confirm with the broadcaster guide before kickoff.
                </p>
                <dl className="mt-4 space-y-3">
                  {broadcasterGuide(match.competition.slug).map((g) => (
                    <div key={g.region} className="grid gap-1 sm:grid-cols-[220px_1fr]">
                      <dt className="text-sm font-semibold text-white">{g.region}</dt>
                      <dd className="text-sm leading-relaxed text-zinc-300">{g.guidance}</dd>
                    </div>
                  ))}
                </dl>
                <h3 className="mt-6 text-base font-bold text-white">Kickoff time</h3>
                <ul className="mt-2 grid gap-1 text-sm text-zinc-300 sm:grid-cols-2">
                  {kickoffTimes(match.kickoff).map((k) => (
                    <li key={k.label}><span className="font-semibold text-white">{k.label}:</span> {k.time}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Match preview */}
            <div className="mt-8 space-y-4 border-t border-rule pt-6 font-serif text-[1.0625rem] leading-[1.7] text-zinc-200">
              <h2 className="text-lg font-bold text-white sm:text-xl">Match Preview</h2>
              {preview.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
              {match.referee && (
                <p className="text-xs text-zinc-500">Referee: {match.referee}</p>
              )}
            </div>

            {/* Lineups (only when the provider supplies them) */}
            {(match.lineups?.home || match.lineups?.away) && (
              <div className="mt-8 border-t border-rule pt-6">
                <h2 className="text-lg font-bold text-white sm:text-xl">Predicted Lineups</h2>
                <div className="mt-4 grid gap-6 sm:grid-cols-2">
                  {[match.lineups.home, match.lineups.away].filter(Boolean).map((lineup) => (
                    <div key={lineup!.team.id}>
                      <p className="text-sm font-semibold text-amber-300">{lineup!.team.name}{lineup!.formation ? ` (${lineup!.formation})` : ""}</p>
                      <ul className="mt-2 divide-y divide-rule text-sm text-zinc-300">
                        {lineup!.startingXI.map((p, i) => (
                          <li key={i} className="py-1.5">{p.shirtNumber ? `${p.shirtNumber}. ` : ""}{p.name}{p.position ? ` (${p.position})` : ""}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {!match.lineups?.home && !match.lineups?.away && match.status === "scheduled" && (
              <p className="mt-8 border-t border-rule pt-6 text-sm text-zinc-500">
                Confirmed lineups are typically published shortly before kickoff.
              </p>
            )}

            {/* Head-to-head */}
            {match.headToHead && match.headToHead.meetings.length > 0 && (
              <div className="mt-8 border-t border-rule pt-6">
                <h2 className="text-lg font-bold text-white sm:text-xl">Head-to-Head</h2>
                <div className="mt-4">
                  <H2HList h2h={match.headToHead} />
                </div>
              </div>
            )}

            {/* Standings */}
            {match.standings && match.standings.length > 0 && (
              <div className="mt-8 border-t border-rule pt-6">
                <h2 className="text-lg font-bold text-white sm:text-xl">{match.competition.name} Table</h2>
                <div className="mt-4">
                  <StandingsTable rows={match.standings} highlightTeamIds={[match.homeTeam.id, match.awayTeam.id]} />
                </div>
              </div>
            )}

            {/* FAQ */}
            <div className="mt-8 border-t border-rule pt-6">
              <h2 className="text-lg font-bold text-white sm:text-xl">Frequently Asked Questions</h2>
              <div className="mt-4">
                <MatchFAQ faqs={faqs} />
              </div>
            </div>

            {match.watchLiveUrl.startsWith("http") && (
              <div className="mt-8 border-t border-rule pt-6">
                <WatchLiveButton href={match.watchLiveUrl} />
              </div>
            )}
          </div>

          {/* Related matches */}
          {relatedMatches.length > 0 && (
            <section className="mt-8">
              <h2 className="section-rule text-xl font-bold text-white sm:text-[1.375rem]">More from {match.competition.name}</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {relatedMatches.map((m) => (
                  <MatchCard key={m.id} match={m} />
                ))}
              </div>
            </section>
          )}

          {/* Related blog articles */}
          {relatedArticles.length > 0 && (
            <section className="mt-8">
              <h2 className="section-rule text-xl font-bold text-white sm:text-[1.375rem]">Related Football Articles</h2>
              <div className="grid gap-4 sm:grid-cols-3">
                {relatedArticles.map((a) => (
                  <Link
                    key={a.slug}
                    href={`/article/${a.slug}`}
                    className="card-fd group block py-4"
                  >
                    <p className="text-sm font-semibold leading-snug text-white decoration-amber-400 decoration-2 underline-offset-4 group-hover:underline">{a.title}</p>
                    <p className="mt-2 line-clamp-2 text-xs text-zinc-400">{a.excerpt}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
    </>
  );
}
