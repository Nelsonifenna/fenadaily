import Link from "next/link";
import { ArticleCard } from "@/components/ArticleCard";
import { StoryRow } from "@/components/StoryRow";
import { LeadStory } from "@/components/LeadStory";
import { HeadlineList } from "@/components/HeadlineList";
import { SectionHeader } from "@/components/SectionHeader";
import { PredictionsStrip } from "@/components/predictions/PredictionsStrip";
import { getFeaturedStory, getLatestPosts, getCategoryHighlights, categoryToSlug, type Article } from "@/lib/content";
import { CATEGORIES } from "@/lib/categories";

const MAX_DESKS = 4;

// Explicit ISR window matching the WordPress post fetch cache (1h).
// The publish webhook revalidates "/" immediately; this is only the
// fallback if that webhook is missing or misfires, and it keeps the
// heaviest-per-render page from ever rendering per visitor.
export const revalidate = 3600;

function todayLabel(): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Lagos",
  }).format(new Date());
}

export default async function Home() {
  const [featuredStory, latestPosts, categoryHighlights] = await Promise.all([
    getFeaturedStory(),
    getLatestPosts(40),
    getCategoryHighlights(),
  ]);

  // Every story appears once on the page: each module takes from the pool of
  // stories not already shown above it.
  const used = new Set<string>(featuredStory ? [featuredStory.slug] : []);
  const take = (list: Article[], n: number) => {
    const out = list.filter((p) => !used.has(p.slug)).slice(0, n);
    out.forEach((p) => used.add(p.slug));
    return out;
  };

  const latestColumn = take(latestPosts, 5);
  const moreTop = take(latestPosts, 4);
  // "Editor's picks" only when editors have actually marked stories sticky
  // in WordPress — no invented "trending"/"most read" ranking.
  const editorsPicks = take(latestPosts.filter((p) => p.trending), 4);

  const desks = CATEGORIES.map(({ slug, label }) => {
    const pool = latestPosts.filter((p) => categoryToSlug(p.category) === slug && !used.has(p.slug));
    return { slug, label, stories: pool.slice(0, 3) };
  })
    .filter((d) => d.stories.length >= 2)
    .slice(0, MAX_DESKS);
  desks.forEach((d) => d.stories.forEach((s) => used.add(s.slug)));

  const river = take(latestPosts, 10);
  const topics = categoryHighlights.filter((c) => c.count > 0);

  return (
    <main className="text-white">
      {/* ── Dateline: compact brand introduction ── */}
      <div className="border-b border-rule">
        <div className="mx-auto flex max-w-7xl flex-col gap-0.5 px-4 py-3 sm:flex-row sm:items-baseline sm:gap-4 lg:px-8">
          <p className="shrink-0 text-xs font-medium text-zinc-300">{todayLabel()}</p>
          <h1 className="font-sans text-xs font-normal tracking-normal text-zinc-500">
            Independent reporting and explainers on AI, football, crypto, business, technology and politics.
          </h1>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 lg:px-8">
        {/* ── Lead package ── */}
        {featuredStory ? (
          <section aria-label="Top story" className="grid gap-8 py-6 sm:py-8 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-8">
              <LeadStory article={featuredStory} />
            </div>
            {latestColumn.length > 0 && (
              <aside aria-labelledby="latest-h" className="lg:col-span-4 lg:border-l lg:border-rule lg:pl-8">
                <div className="section-rule">
                  <h2 id="latest-h" className="text-xl text-white">Latest</h2>
                </div>
                <HeadlineList articles={latestColumn} />
              </aside>
            )}
          </section>
        ) : (
          <p className="py-16 text-center text-zinc-400">No stories published yet. Check back soon.</p>
        )}

        {/* ── More top stories ── */}
        {moreTop.length > 0 && (
          <section aria-labelledby="more-top-h" className="pt-2">
            <h2 id="more-top-h" className="sr-only">More top stories</h2>
            <div className="grid gap-5 sm:grid-cols-2 sm:gap-x-6 sm:gap-y-8 lg:grid-cols-4">
              {moreTop.map((item) => (
                <ArticleCard
                  key={item.slug}
                  article={item}
                  showExcerpt={false}
                  compactOnMobile
                  imageSizes="(max-width: 1024px) 50vw, 300px"
                />
              ))}
            </div>
          </section>
        )}

        {/* ── Editor's picks (only when stories are marked sticky) ── */}
        {editorsPicks.length > 0 && (
          <section className="mt-12">
            <SectionHeader title="Editor's picks" />
            <div className="grid gap-x-10 md:grid-cols-2">
              <div>
                {editorsPicks.slice(0, Math.ceil(editorsPicks.length / 2)).map((item, i) => (
                  <StoryRow key={item.slug} article={item} rank={i + 1} />
                ))}
              </div>
              <div className="border-t border-rule pt-4 md:border-t-0 md:pt-0">
                {editorsPicks.slice(Math.ceil(editorsPicks.length / 2)).map((item, i) => (
                  <StoryRow key={item.slug} article={item} rank={Math.ceil(editorsPicks.length / 2) + i + 1} />
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ── Predictions (renders nothing until predictions exist) ── */}
        <div className="mt-12 empty:hidden">
          <PredictionsStrip />
        </div>

        {/* ── Section desks ── */}
        {desks.length > 0 && (
          <div className={`mt-12 grid gap-x-8 gap-y-12 sm:grid-cols-2 ${desks.length >= 3 ? "lg:grid-cols-4" : ""}`}>
            {desks.map((desk) => (
              <section key={desk.slug} aria-labelledby={`desk-${desk.slug}`}>
                <div className="section-rule">
                  <h2 id={`desk-${desk.slug}`} className="text-xl text-white">
                    <Link href={`/category/${desk.slug}`} className="hover:text-amber-200">{desk.label}</Link>
                  </h2>
                  <Link href={`/category/${desk.slug}`} className="inline-flex min-h-10 items-center text-[0.8125rem] text-zinc-400 hover:text-amber-300">
                    More <span aria-hidden>→</span>
                  </Link>
                </div>
                <ArticleCard article={desk.stories[0]} showExcerpt={false} imageSizes="(max-width: 640px) 100vw, 300px" />
                {desk.stories.length > 1 && (
                  <div className="mt-4 border-t border-rule pt-4">
                    <HeadlineList articles={desk.stories.slice(1)} showKicker={false} />
                  </div>
                )}
              </section>
            ))}
          </div>
        )}

        {/* ── Latest stories ── */}
        {river.length > 0 && (
          <section className="mt-12">
            <SectionHeader title="More from Fena Daily" />
            <div className="grid gap-x-10 md:grid-cols-2">
              <div>
                {river.slice(0, Math.ceil(river.length / 2)).map((item) => (
                  <StoryRow key={item.slug} article={item} />
                ))}
              </div>
              <div className="border-t border-rule pt-4 md:border-t-0 md:pt-0">
                {river.slice(Math.ceil(river.length / 2)).map((item) => (
                  <StoryRow key={item.slug} article={item} />
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ── Topic index ── */}
        {topics.length > 0 && (
          <nav aria-label="Browse by topic" className="mt-12">
            <SectionHeader title="Browse by topic" as="h2" />
            <ul className="flex flex-wrap gap-x-6 gap-y-3">
              {topics.map(({ label, slug, count }) => (
                <li key={slug}>
                  <Link href={`/category/${slug}`} className="group inline-flex min-h-10 items-center gap-1.5 text-[0.9375rem] text-zinc-200 hover:text-white">
                    <span className="font-serif text-lg group-hover:underline group-hover:decoration-gold-rule/70 group-hover:underline-offset-4">{label}</span>{" "}
                    <span className="text-xs text-zinc-500">{count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </main>
  );
}
