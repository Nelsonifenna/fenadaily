import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FootballBreadcrumb } from "@/components/football/FootballBreadcrumb";
import { AuthorByline } from "@/components/AuthorByline";
import { BookingCodePanel } from "@/components/predictions/BookingCodePanel";
import { PredictionCard } from "@/components/predictions/PredictionCard";
import { PredictionShare } from "@/components/predictions/PredictionShare";
import { SelectionCard } from "@/components/predictions/SelectionCard";
import { OutcomeBadge, TypePill } from "@/components/predictions/ui";
import { getAllPredictions, getFootballMatchLinks, getPredictionBySlug } from "@/predictions/data";
import {
  OUTCOME_LABELS,
  effectiveStatus,
  formatDay,
  isIndexable,
  isPlausibleSlug,
  isSettled,
  matchDate,
  relatedPredictions,
  selectionCountLabel,
  seoDescription,
  seoTitle,
  shareText,
  totalOdds,
  typeLabel,
} from "@/predictions/logic";
import { breadcrumbSchema } from "@/predictions/page-meta";
import { SITE_URL, predictionOgImagePath, predictionOgImageUrl, predictionUrl } from "@/predictions/urls";
import { getDefaultAuthor } from "@/lib/authors";

export const revalidate = 600;

// Rendered on first request, then cached (ISR) and refreshed by the
// WordPress webhook — no build-time dependency on the CMS.
export async function generateStaticParams() {
  return [];
}

type Params = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  if (!isPlausibleSlug(slug)) return null;
  return getPredictionBySlug(slug);
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const p = await load(slug);
  if (!p) {
    return { title: "Prediction Not Found", robots: { index: false, follow: false } };
  }

  const title = seoTitle(p);
  const description = seoDescription(p);
  const url = predictionUrl(p.slug);
  const image = predictionOgImageUrl(p);
  const imageAlt = `${p.title} — Fena Daily Predictions`;
  const author = getDefaultAuthor();

  return {
    title,
    description,
    alternates: { canonical: url },
    robots: isIndexable(p) ? undefined : { index: false, follow: true },
    openGraph: {
      type: "article",
      url,
      siteName: "Fena Daily",
      title: `${title} | Fena Daily`,
      description,
      images: [{ url: image, width: 1200, height: 630, alt: imageAlt, type: "image/png" }],
      publishedTime: p.datePublished,
      modifiedTime: p.dateModified,
      authors: [`${SITE_URL}/author/${author.slug}`],
      section: "Football Predictions",
      tags: ["Football predictions", typeLabel(p)],
      locale: "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | Fena Daily`,
      description,
      images: [{ url: image, alt: imageAlt }],
      site: "@fenadaily",
      creator: "@fenadaily",
    },
  };
}

export default async function PredictionPage({ params }: Params) {
  const { slug } = await params;
  const p = await load(slug);
  if (!p) notFound();

  const [all, matchLinks] = await Promise.all([getAllPredictions(), getFootballMatchLinks(p.selections)]);
  const now = new Date();
  const status = effectiveStatus(p);
  const odds = totalOdds(p);
  const url = predictionUrl(p.slug);
  const related = relatedPredictions(p, all, 3);
  const author = getDefaultAuthor();
  const edited = new Date(p.dateModified).getTime() - new Date(p.datePublished).getTime() > 5 * 60 * 1000;
  const hasAnalysis = p.content.replace(/<[^>]*>/g, "").trim().length > 0;

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": `${url}#article`,
        headline: p.title.slice(0, 110),
        description: seoDescription(p),
        url,
        datePublished: p.datePublished,
        dateModified: p.dateModified,
        author: { "@type": "Person", "@id": `${SITE_URL}/author/${author.slug}#person`, name: author.name, url: `${SITE_URL}/author/${author.slug}` },
        publisher: { "@id": `${SITE_URL}/#organization` },
        image: { "@type": "ImageObject", url: predictionOgImageUrl(p), width: 1200, height: 630 },
        mainEntityOfPage: { "@type": "WebPage", "@id": url },
        articleSection: "Football Predictions",
        isPartOf: { "@id": `${SITE_URL}/#website` },
        inLanguage: "en-US",
      },
      breadcrumbSchema([
        { name: "Home", path: "" },
        { name: "Predictions", path: "/predictions" },
        { name: p.title, path: `/predictions/${p.slug}` },
      ]),
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <FootballBreadcrumb items={[{ label: "Home", href: "/" }, { label: "Predictions", href: "/predictions" }, { label: p.title }]} />

      <article className="space-y-6">
        {/* ── Header ── */}
        <header className="rounded-2xl border border-white/10 bg-zinc-950/85 p-5 shadow-2xl shadow-black/30 sm:rounded-[28px] sm:p-8 md:p-10">
          <div className="flex flex-wrap items-center gap-2">
            <TypePill label={typeLabel(p)} />
            <OutcomeBadge status={status} size="md" />
          </div>
          <h1 className="mt-4 text-2xl font-bold leading-[1.15] tracking-tight text-white sm:text-3xl md:text-4xl">{p.title}</h1>
          {p.excerpt && <p className="mt-4 max-w-3xl text-base leading-relaxed text-zinc-300 sm:text-lg">{p.excerpt}</p>}

          <div className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 border-y border-white/10 py-3 text-sm text-zinc-300">
            <AuthorByline authorName={author.name} authorSlug={author.slug} />
            <span className="text-zinc-600">·</span>
            <span>
              Published <time dateTime={p.datePublished}>{formatDay(p.datePublished)}</time>
            </span>
            {edited && (
              <>
                <span className="text-zinc-600">·</span>
                <span>
                  Updated <time dateTime={p.dateModified}>{formatDay(p.dateModified)}</time>
                </span>
              </>
            )}
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-white/[0.03] px-4 py-3 ring-1 ring-white/[0.06]">
              <dt className="text-[11px] uppercase tracking-wide text-zinc-500">Match date</dt>
              <dd className="mt-1 text-sm font-semibold text-white"><time dateTime={matchDate(p)}>{formatDay(matchDate(p), { weekday: true })}</time></dd>
            </div>
            <div className="rounded-xl bg-white/[0.03] px-4 py-3 ring-1 ring-white/[0.06]">
              <dt className="text-[11px] uppercase tracking-wide text-zinc-500">Selections</dt>
              <dd className="mt-1 text-sm font-semibold text-white">{p.selections.length > 0 ? selectionCountLabel(p.selections.length) : "Analysis only"}</dd>
            </div>
            {odds && (
              <div className="rounded-xl bg-white/[0.03] px-4 py-3 ring-1 ring-white/[0.06]">
                <dt className="text-[11px] uppercase tracking-wide text-zinc-500">{odds.source === "calculated" ? "Total odds (calculated)" : p.selections.length > 1 ? "Total odds" : "Odds"}</dt>
                <dd className="mt-1 font-mono text-sm font-bold text-amber-200">{odds.value.toFixed(2)}</dd>
              </div>
            )}
            {p.booking?.bookmaker && (
              <div className="rounded-xl bg-white/[0.03] px-4 py-3 ring-1 ring-white/[0.06]">
                <dt className="text-[11px] uppercase tracking-wide text-zinc-500">Bookmaker</dt>
                <dd className="mt-1 text-sm font-semibold text-white">{p.booking.bookmaker}</dd>
              </div>
            )}
          </dl>

          <div className="mt-5 flex flex-wrap items-center gap-3 text-sm">
            {p.selections.length > 0 && (
              <a href="#selections" className="inline-flex min-h-10 items-center rounded-full border border-white/15 px-4 text-zinc-200 transition-colors hover:border-amber-400/40 hover:text-amber-200">
                Jump to selections ↓
              </a>
            )}
            {p.booking?.code && (
              <a href="#booking-code" className="inline-flex min-h-10 items-center rounded-full bg-amber-400 px-4 font-semibold text-slate-950 transition-colors hover:bg-amber-300">
                Booking code ↓
              </a>
            )}
            <PredictionShare variant="compact" url={url} title={p.title} text={shareText(p)} slug={p.slug} />
          </div>

          {p.image && (
            <div className="relative mt-6 aspect-video w-full overflow-hidden rounded-xl sm:rounded-2xl">
              <Image src={p.image} alt={p.imageAlt || p.title} fill priority sizes="(max-width: 1152px) 100vw, 1100px" className="object-cover" />
            </div>
          )}
        </header>

        {/* ── Result (once settled) ── */}
        {isSettled(status) && (
          <section aria-labelledby="result-h" className={`rounded-2xl border p-5 sm:p-6 ${status === "won" ? "border-emerald-400/30 bg-emerald-400/[0.05]" : status === "lost" ? "border-red-400/30 bg-red-500/[0.05]" : "border-white/10 bg-zinc-950/70"}`}>
            <h2 id="result-h" className="text-xs font-semibold uppercase tracking-[0.35em] text-zinc-300">Result</h2>
            <p className="mt-2 text-xl font-bold text-white">This prediction {status === "void" ? "was voided" : status === "won" ? "won" : "lost"}.</p>
            {p.resultNote && <p className="mt-2 text-sm text-zinc-300">{p.resultNote}</p>}
            {p.settledAt && (
              <p className="mt-2 text-xs text-zinc-500">
                Settled <time dateTime={p.settledAt}>{formatDay(p.settledAt)}</time>. Settled predictions stay in the{" "}
                <Link href="/predictions/results" className="text-amber-300 hover:text-amber-200">public results history</Link>.
              </p>
            )}
          </section>
        )}

        {/* ── Analysis ── */}
        {hasAnalysis && (
          <section aria-labelledby="analysis-h" className="rounded-2xl border border-white/10 bg-zinc-950/85 p-5 sm:rounded-[28px] sm:p-8 md:p-10">
            <h2 id="analysis-h" className="text-xs font-semibold uppercase tracking-[0.35em] text-amber-300">Analysis</h2>
            <div
              className="mt-4 max-w-none text-[1.0625rem] leading-[1.8] text-zinc-200 [&_a]:text-amber-300 [&_a:hover]:text-amber-200 [&_blockquote]:mt-6 [&_blockquote]:border-l-2 [&_blockquote]:border-amber-400/50 [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-zinc-400 [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-white [&_h3]:mt-6 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-white [&_img]:max-w-full [&_img]:rounded-xl [&_li]:mt-1.5 [&_ol]:mt-4 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mt-4 [&_table]:mt-4 [&_table]:w-full [&_table]:text-sm [&_td]:border-t [&_td]:border-white/10 [&_td]:py-2 [&_th]:py-2 [&_th]:text-left [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:pl-5"
              dangerouslySetInnerHTML={{ __html: p.content }}
            />
          </section>
        )}

        {/* ── Selections ── */}
        {p.selections.length > 0 && (
          <section id="selections" aria-labelledby="selections-h" className="scroll-mt-28">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <h2 id="selections-h" className="text-lg font-bold text-white sm:text-xl">
                {p.selections.length === 1 ? "The selection" : `The ${p.selections.length} selections`}
              </h2>
              {odds && p.selections.length > 1 && (
                <p className="text-sm text-zinc-400">
                  {odds.source === "calculated" ? "Total odds (calculated from each selection)" : "Total odds"}:{" "}
                  <span className="font-mono font-bold text-amber-200">{odds.value.toFixed(2)}</span>
                </p>
              )}
            </div>
            <ol className="grid gap-4 sm:grid-cols-2">
              {p.selections.map((s, i) => (
                <SelectionCard key={i} selection={s} index={i} matchHref={matchLinks[i]} />
              ))}
            </ol>
            <p className="mt-3 text-xs text-zinc-500">Odds are as published and may have changed since. Kickoff times are West Africa Time (WAT).</p>
          </section>
        )}

        {/* ── Booking code ── */}
        {(p.booking || p.selections.length > 1) && <BookingCodePanel prediction={p} now={now} />}

        {/* ── Risk ── */}
        <section aria-labelledby="risk-h" className="rounded-2xl border border-white/10 bg-zinc-950/70 p-5 sm:p-6">
          <h2 id="risk-h" className="text-xs font-semibold uppercase tracking-[0.35em] text-amber-300">Risk</h2>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed text-zinc-300">
            {p.riskNote && <li>{p.riskNote}</li>}
            {p.confidence !== null && (
              <li>
                Editor&apos;s confidence: <strong className="text-white">{p.confidence} / 5</strong>. This is a subjective opinion, not a probability or a guarantee.
              </li>
            )}
            {p.selections.length > 1 && (
              <li>Every selection must win for an accumulator to pay out. More selections means a bigger potential return, and a much smaller chance of winning.</li>
            )}
            <li>No prediction is guaranteed. Only stake what you can afford to lose. 18+.</li>
          </ul>
        </section>

        {/* ── Share ── */}
        <PredictionShare url={url} title={p.title} text={shareText(p)} slug={p.slug} imagePath={predictionOgImagePath(p)} />

        {/* ── Change history ── */}
        {p.statusLog.length > 0 && (
          <details className="rounded-2xl border border-white/10 bg-zinc-950/60 p-5 text-sm text-zinc-400">
            <summary className="cursor-pointer font-medium text-zinc-300">Result history</summary>
            <ul className="mt-3 space-y-1 text-xs">
              {p.statusLog.map((e, i) => (
                <li key={i}>
                  <time dateTime={e.at}>{formatDay(e.at)}</time>: {OUTCOME_LABELS[e.from]} → {OUTCOME_LABELS[e.to]}
                </li>
              ))}
            </ul>
          </details>
        )}
      </article>

      {/* ── Related ── */}
      {related.length > 0 && (
        <section className="mt-12" aria-labelledby="related-h">
          <div className="mb-4 flex items-end justify-between gap-3">
            <h2 id="related-h" className="text-lg font-bold text-white sm:text-xl">More predictions</h2>
            <Link href="/predictions" className="text-xs font-medium text-zinc-400 transition-colors hover:text-amber-300">
              All predictions →
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((r) => (
              <PredictionCard key={r.slug} prediction={r} showImage={false} />
            ))}
          </div>
        </section>
      )}

      <p className="mt-8">
        <Link href="/predictions" className="text-sm font-medium text-amber-300 transition-colors hover:text-amber-200">
          ← Back to today&apos;s predictions
        </Link>
      </p>
    </>
  );
}
