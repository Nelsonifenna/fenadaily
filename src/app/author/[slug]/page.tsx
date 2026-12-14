import type { Metadata } from "next";
import { jsonLd } from "@/lib/json-ld";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { AUTHORS, getAuthorBySlug, getAuthorXHandle, authorPhotoExists } from "@/lib/authors";
import { getArticlesByAuthor, categoryToSlug } from "@/lib/content";
import { CATEGORIES } from "@/lib/categories";
import { ArticleCard } from "@/components/ArticleCard";
import { AuthorSocialLinks } from "@/components/AuthorSocialLinks";

export const revalidate = 300;
// Fixed slug set: unknown slugs are a real 404, not a rendered thin page
// that crawlers can mint without limit.
export const dynamicParams = false; // 5m, matches WordPress post fetch window

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.fenadaily.com";

type Params = { slug: string };

export function generateStaticParams() {
  return AUTHORS.map(({ slug }) => ({ slug }));
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const author = getAuthorBySlug(slug);
  if (!author) return { title: "Author Not Found", robots: { index: false, follow: false } };

  const description = `${author.name}, ${author.jobTitle} at Fena Daily. ${author.bio}`;
  const authorUrl = `${SITE_URL}/author/${slug}`;
  const hasPhoto = authorPhotoExists(author);
  const ogImage = hasPhoto
    ? { url: author.photo, width: 800, height: 800, alt: author.name }
    : { url: `/api/og?title=${encodeURIComponent(author.name)}&category=${encodeURIComponent(author.jobTitle)}&type=article`, width: 1200, height: 630, alt: author.name };

  return {
    title: `${author.name}, ${author.jobTitle}`,
    description,
    alternates: { canonical: authorUrl, types: { "application/rss+xml": [{ url: "/feed.xml", title: "Fena Daily" }] } },
    openGraph: {
      type: "profile",
      url: authorUrl,
      title: `${author.name} | Fena Daily`,
      description,
      images: [ogImage],
    },
    twitter: {
      card: "summary_large_image",
      title: `${author.name} | Fena Daily`,
      description,
      images: [ogImage.url],
      creator: getAuthorXHandle(author),
    },
  };
}

export default async function AuthorPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const author = getAuthorBySlug(slug);
  if (!author) {
    notFound();
  }

  const articles = await getArticlesByAuthor(slug, 100);
  const authorUrl = `${SITE_URL}/author/${slug}`;
  const hasPhoto = authorPhotoExists(author);

  const categoryCounts = new Map<string, number>();
  for (const a of articles) categoryCounts.set(a.category, (categoryCounts.get(a.category) ?? 0) + 1);
  const categoriesCovered = Array.from(categoryCounts.keys()).sort(
    (a, b) => (categoryCounts.get(b) ?? 0) - (categoryCounts.get(a) ?? 0) || a.localeCompare(b),
  );
  const latestArticle = articles[0];
  const parsedLatest = latestArticle ? new Date(latestArticle.datePublished) : null;
  const latestDate = parsedLatest && !Number.isNaN(parsedLatest.getTime()) ? parsedLatest : null;
  const latestDayMonth = latestDate
    ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(latestDate)
    : "—";
  const latestYear = latestDate
    ? new Intl.DateTimeFormat("en-GB", { year: "numeric", timeZone: "UTC" }).format(latestDate)
    : null;

  const aboutParagraphs = author.aboutBio?.filter((paragraph) => paragraph.trim().length > 0);
  const latestSix = articles.slice(0, 6);
  const remaining = articles.slice(6);

  const stats = [
    { label: "Articles", value: String(articles.length) },
    { label: "Categories", value: String(categoriesCovered.length) },
    { label: latestYear ? `Latest · ${latestYear}` : "Latest Article", value: latestDayMonth },
    { label: "Years Writing", value: `${author.yearsWriting}+` },
  ];

  const pageSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": `${authorUrl}#person`,
        name: author.name,
        jobTitle: author.jobTitle,
        description: author.bio,
        url: authorUrl,
        email: author.email,
        ...(hasPhoto ? { image: `${SITE_URL}${author.photo}` } : {}),
        sameAs: author.social.filter((s) => s.icon !== "email").map((s) => s.href),
        worksFor: { "@id": `${SITE_URL}/#organization` },
        knowsAbout: categoriesCovered,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home",    item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Authors", item: `${SITE_URL}/authors` },
          { "@type": "ListItem", position: 3, name: author.name, item: authorUrl },
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(pageSchema) }}
      />
      <main className="text-white">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:py-10 lg:px-8">

          {/* Breadcrumbs */}
          <nav aria-label="Breadcrumb" className="mb-5">
            <ol className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500">
              <li><Link href="/" className="transition-colors hover:text-zinc-300">Home</Link></li>
              <li aria-hidden className="select-none">›</li>
              <li><Link href="/authors" className="transition-colors hover:text-zinc-300">Authors</Link></li>
              <li aria-hidden className="select-none">›</li>
              <li className="text-zinc-400" aria-current="page">{author.name}</li>
            </ol>
          </nav>

          {/* ── Hero ── */}
          <div className="card-fd pt-8">
            <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center">
              {hasPhoto ? (
                <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-full ring-1 ring-rule sm:h-32 sm:w-32">
                  <Image
                    src={author.photo}
                    alt={author.name}
                    fill
                    sizes="128px"
                    className="object-cover"
                    priority
                  />
                </div>
              ) : (
                <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-full bg-zinc-900 font-serif text-4xl font-semibold text-amber-200 ring-1 ring-rule sm:h-32 sm:w-32">
                  {initials(author.name)}
                </div>
              )}

              <div className="min-w-0">
                <p className="kicker">{author.jobTitle}</p>
                <h1 className="mt-2 text-[2rem] leading-[1.08] text-white sm:text-[2.75rem]">
                  {author.name}
                </h1>
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-zinc-300 sm:text-base">
                  {author.bio}
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-1">
                  <Link
                    href="#articles"
                    className="inline-flex min-h-11 items-center rounded-full bg-amber-400 px-5 text-sm font-semibold text-slate-950 transition-colors hover:bg-[#f59e0b]"
                  >
                    View Articles
                  </Link>
                  <a
                    href={`mailto:${author.email}`}
                    className="link-fd min-h-11 text-sm text-zinc-200 hover:text-white"
                  >
                    Contact
                  </a>
                  <span aria-hidden className="hidden h-5 w-px bg-rule md:block" />
                  <AuthorSocialLinks links={author.social} authorName={author.name} className="-ml-[13px] md:ml-0" />
                </div>
              </div>
            </div>

            {/* Stats */}
            <div className="mt-7 grid grid-cols-2 gap-x-6 gap-y-6 border-t border-rule pt-6 sm:grid-cols-4 sm:gap-x-8">
              {stats.map(({ label, value }) => (
                <div key={label} className="border-l border-rule pl-4">
                  <p className="whitespace-nowrap font-serif text-[1.75rem] font-semibold leading-none text-white sm:text-3xl">{value}</p>
                  <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-500">{label}</p>
                </div>
              ))}
            </div>

            {/* Editorial coverage badges */}
            {categoriesCovered.length > 0 && (
              <div className="mt-7 border-t border-rule pt-5">
                <p className="kicker mb-2 text-zinc-500">
                  Editorial Coverage
                </p>
                <div className="grid max-w-lg grid-cols-2 gap-x-8 md:max-w-none md:grid-cols-5">
                  {categoriesCovered.map((cat) => {
                    const known = CATEGORIES.find((c) => c.label === cat);
                    return (
                      <Link
                        key={cat}
                        href={`/category/${known?.slug ?? categoryToSlug(cat)}`}
                        aria-label={`${cat}, ${categoryCounts.get(cat)} articles`}
                        className="link-fd justify-self-start text-sm text-zinc-200 hover:text-amber-200"
                      >
                        {cat}
                        <span aria-hidden className="ml-1.5 text-xs tabular-nums text-zinc-500">{categoryCounts.get(cat)}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* ── About ── */}
          <section className="mt-5 card-fd pt-5">
            <h2 className="text-xl font-bold text-white sm:text-2xl">About {author.name}</h2>
            <div className="mt-4 space-y-4 text-sm leading-relaxed text-zinc-300 sm:text-base">
              {(aboutParagraphs?.length ? aboutParagraphs : [author.bio]).map((paragraph, index) => (
                <p key={`${index}-${paragraph}`}>{paragraph}</p>
              ))}
            </div>
          </section>

          {/* ── Latest Articles ── */}
          {latestSix.length > 0 && (
            <section id="articles" className="mt-8 scroll-mt-24">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-white sm:text-xl">Latest Articles</h2>
                <span className="text-xs text-zinc-500">{articles.length} total</span>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
                {latestSix.map((article) => (
                  <ArticleCard key={article.slug} article={article} />
                ))}
              </div>
            </section>
          )}

          {/* ── All other published articles ── */}
          {remaining.length > 0 && (
            <section className="mt-10">
              <h2 className="mb-4 text-lg font-bold text-white sm:text-xl">More from {author.name}</h2>
              <div className="grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
                {remaining.map((article) => (
                  <ArticleCard key={article.slug} article={article} />
                ))}
              </div>
            </section>
          )}

          {articles.length === 0 && (
            <div className="mt-8 card-fd border-b border-rule py-12 text-center sm:py-16">
              <p className="text-3xl text-amber-300">✦</p>
              <h2 className="mt-4 text-lg font-semibold text-white sm:text-xl">No articles published yet</h2>
              <p className="mx-auto mt-3 max-w-sm text-sm text-zinc-400">Check back soon.</p>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
