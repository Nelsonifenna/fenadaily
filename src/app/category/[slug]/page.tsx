import type { Metadata } from "next";
import { jsonLd } from "@/lib/json-ld";
import Link from "next/link";
import { ArticleCard } from "@/components/ArticleCard";
import { LeadStory } from "@/components/LeadStory";
import { StoryRow } from "@/components/StoryRow";
import { SectionHeader } from "@/components/SectionHeader";
import { displayExcerpt } from "@/components/story-utils";
import { getPostsByCategory } from "@/lib/wordpress";
import { CATEGORIES } from "@/lib/categories";

function getCategoryLabel(slug: string): string {
  return CATEGORIES.find((c) => c.slug === slug)?.label
    ?? slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function getCategoryDescription(slug: string): string {
  return CATEGORIES.find((c) => c.slug === slug)?.description ?? "";
}

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.fenadaily.com";

// ISR: without this the category route rendered on every request (the
// most-invoked route on Vercel, largely crawlers), even though the
// underlying WordPress fetches were cached. 5m matches the WordPress post
// fetch window, so new articles appear in listings within minutes with
// no publish webhook and no manual redeploy.
export const revalidate = 300;
// Fixed slug set: unknown slugs are a real 404, not a rendered thin page
// that crawlers can mint without limit.
export const dynamicParams = false;

// The category set is fixed (src/lib/categories.ts), so pre-render all
// of them at build time. Unknown slugs still render on first request.
export function generateStaticParams() {
  return CATEGORIES.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const label = getCategoryLabel(slug);
  const description = getCategoryDescription(slug) || `Browse all ${label} articles on Fena Daily.`;
  const ogImageUrl = `/api/og?title=${encodeURIComponent(label)}&type=category`;

  // Empty categories render a thin "Coming soon" placeholder — keep them out of
  // the index until they have content, without any manual upkeep. They self-correct
  // (re-index automatically) the moment the category gets its first article.
  const posts = await getPostsByCategory(slug, 1);
  const isEmpty = posts.length === 0;

  return {
    title: label,
    description,
    alternates: { canonical: `${SITE_URL}/category/${slug}`, types: { "application/rss+xml": [{ url: "/feed.xml", title: "Fena Daily" }] } },
    ...(isEmpty ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      type: "website",
      url: `${SITE_URL}/category/${slug}`,
      title: `${label} | Fena Daily`,
      description,
      images: [{ url: ogImageUrl, width: 1200, height: 630, alt: label }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${label} | Fena Daily`,
      description,
      images: [ogImageUrl],
    },
  };
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const label = getCategoryLabel(slug);
  const description = getCategoryDescription(slug);
  const posts = await getPostsByCategory(slug, 24);
  const categoryUrl = `${SITE_URL}/category/${slug}`;

  // CollectionPage + BreadcrumbList — combined @graph for this listing page
  const pageSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${categoryUrl}#webpage`,
        name: `${label} | Fena Daily`,
        description: description || `Browse all ${label} articles on Fena Daily.`,
        url: categoryUrl,
        isPartOf: { "@id": `${SITE_URL}/#website` },
        about: { "@type": "Thing", name: label },
        inLanguage: "en-US",
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home",  item: SITE_URL },
          { "@type": "ListItem", position: 2, name: label,   item: categoryUrl },
        ],
      },
    ],
  };

  const sectionPosts = posts.map((p) => ({ ...p, category: label }));
  const [lead, ...others] = sectionPosts;
  const secondary = others.slice(0, 4);
  const rest = others.slice(4);
  const isFootball = slug === "football";

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(pageSchema) }}
      />
      <main className="text-white">
        <div className="mx-auto max-w-7xl px-4 pt-5 sm:pt-8 lg:px-8">
          {/* ── Section masthead ── */}
          <header className="border-b border-rule-strong pb-5">
            <nav aria-label="Breadcrumb">
              <ol className="flex items-center gap-1.5 text-xs text-zinc-500">
                <li><Link href="/" className="hover:text-zinc-300">Home</Link></li>
                <li aria-hidden className="select-none">/</li>
                <li className="text-zinc-400" aria-current="page">{label}</li>
              </ol>
            </nav>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between sm:gap-8">
              <div>
                <h1 className="text-[2.25rem] leading-none text-white sm:text-5xl">{label}</h1>
                {description && <p className="dek mt-2.5 max-w-xl text-base sm:text-[1.0625rem]">{displayExcerpt(description)}</p>}
              </div>
              <p className="shrink-0 text-xs text-zinc-500">
                {posts.length > 0 ? `${posts.length} ${posts.length === 1 ? "story" : "stories"}` : "No stories yet"}
              </p>
            </div>
          </header>

          {/* ── Football: link the section to the sports desk tools ── */}
          {isFootball && (
            <nav aria-label="Football desk" className="flex flex-wrap gap-x-6 gap-y-2 border-b border-rule py-3 text-sm">
              <Link href="/football" className="font-medium text-white hover:text-amber-300">Live scores &amp; fixtures <span aria-hidden>→</span></Link>
              <Link href="/football/today" className="text-zinc-400 hover:text-white">Today&apos;s matches</Link>
              <Link href="/predictions" className="text-zinc-400 hover:text-white">Predictions</Link>
            </nav>
          )}

          {lead ? (
            <>
              <section aria-label={`Latest ${label} story`} className="py-6 sm:py-8">
                <LeadStory article={lead} layout="split" />
              </section>

              {secondary.length > 0 && (
                <section aria-label={`More ${label} stories`} className="pt-2">
                  <div className="grid gap-5 sm:grid-cols-2 sm:gap-x-6 sm:gap-y-8 lg:grid-cols-4">
                    {secondary.map((article) => (
                      <ArticleCard key={article.slug} article={article} compactOnMobile imageSizes="(max-width: 1024px) 50vw, 300px" />
                    ))}
                  </div>
                </section>
              )}

              {rest.length > 0 && (
                <section className="mt-12">
                  <SectionHeader title={`More ${label}`} />
                  <div className="grid gap-x-10 md:grid-cols-2">
                    <div>
                      {rest.slice(0, Math.ceil(rest.length / 2)).map((a) => <StoryRow key={a.slug} article={a} />)}
                    </div>
                    <div className="border-t border-rule pt-4 md:border-t-0 md:pt-0">
                      {rest.slice(Math.ceil(rest.length / 2)).map((a) => <StoryRow key={a.slug} article={a} />)}
                    </div>
                  </div>
                </section>
              )}
            </>
          ) : (
            <div className="py-16 text-center">
              <h2 className="text-2xl text-white">{label} coverage is on its way</h2>
              <p className="mx-auto mt-2 max-w-sm text-sm text-zinc-400">
                Nothing has been published in this section yet. In the meantime, read the latest stories on the homepage.
              </p>
              <Link href="/" className="mt-5 inline-block text-sm font-medium text-amber-300 hover:text-amber-200">
                Go to the homepage <span aria-hidden>→</span>
              </Link>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
