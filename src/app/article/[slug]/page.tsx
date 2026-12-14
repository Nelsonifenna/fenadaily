import Link from "next/link";
import { jsonLd } from "@/lib/json-ld";
import Image from "next/image";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArticleCard } from "@/components/ArticleCard";
import { StoryRow } from "@/components/StoryRow";
import { ShareSection } from "@/components/ShareSection";
import { ReadingProgressBar } from "@/components/ReadingProgressBar";
import { SectionHeader } from "@/components/SectionHeader";
import { displayExcerpt, shortDate } from "@/components/story-utils";
import {
  getArticleBySlug,
  getRelatedArticles,
  getMoreFromCategory,
  getLatestPosts,
  categoryToSlug,
} from "@/lib/content";
import { getAuthorBySlug, getDefaultAuthor, getAuthorXHandle, authorPhotoExists } from "@/lib/authors";
import { getAllPostSlugs } from "@/lib/wordpress";

// 5m ISR: no publish webhook is in use, so this window bounds how long a
// newly published article (or a slug checked before it existed) can stay
// invisible. Re-renders only happen on request after the window lapses.
export const revalidate = 300;

// Pre-render every published article at build time (build CPU is not
// Fluid Active CPU). New slugs not known at build time still render on
// first request and are then cached (dynamicParams defaults to true),
// and getAllPostSlugs returns [] if WordPress is unreachable so the
// build can never fail on this.
export async function generateStaticParams() {
  const slugs = await getAllPostSlugs();
  return slugs.map((slug) => ({ slug }));
}

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.fenadaily.com";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);

  if (!article) {
    return {
      title: "Article Not Found",
      description: "The article you're looking for could not be found.",
      robots: { index: false, follow: false },
    };
  }

  const ogImage = article.image
    ? [{ url: article.image, ...(article.imageWidth ? { width: article.imageWidth, height: article.imageHeight } : {}), alt: article.imageAlt || article.title }]
    : [{ url: `/api/og?title=${encodeURIComponent(article.title)}&category=${encodeURIComponent(article.category)}&type=article`, width: 1200, height: 630, alt: article.title }];

  const author = getAuthorBySlug(article.authorSlug) ?? getDefaultAuthor();
  const authorXHandle = getAuthorXHandle(author);

  return {
    title: article.title,
    description: article.excerpt,
    keywords: [article.category, "Fena Daily"],
    alternates: {
      types: { "application/rss+xml": [{ url: "/feed.xml", title: "Fena Daily" }] },
      canonical: `${SITE_URL}/article/${slug}`,
    },
    openGraph: {
      type: "article",
      url: `${SITE_URL}/article/${slug}`,
      siteName: "Fena Daily",
      title: article.title,
      description: article.excerpt,
      images: ogImage,
      publishedTime: article.datePublished,   // ISO 8601
      modifiedTime: article.dateModified,     // ISO 8601
      authors: [`${SITE_URL}/author/${article.authorSlug}`],
      section: article.category,
      tags: [article.category],
      locale: "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title: article.title,
      description: article.excerpt,
      images: ogImage.map((i) => i.url),
      site: "@fenadaily",
      creator: authorXHandle ?? "@fenadaily",
    },
  };
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);

  if (!article) {
    notFound();
  }

  const [related, moreFromCategory, latestPosts] = await Promise.all([
    getRelatedArticles(article, 3),
    getMoreFromCategory(article.category, article.slug, 4),
    getLatestPosts(7),
  ]);

  const usedSlugs = new Set([article.slug, ...related.map((r) => r.slug), ...moreFromCategory.map((r) => r.slug)]);
  const moreStories = latestPosts.filter((p) => !usedSlugs.has(p.slug)).slice(0, 4);
  // Same-category stories, de-duplicated across the two related queries.
  const relatedStories = [...related, ...moreFromCategory]
    .filter((p, i, arr) => p.slug !== article.slug && arr.findIndex((q) => q.slug === p.slug) === i)
    .slice(0, 4);
  // WordPress articles use <h1> for in-body section headings. The page title
  // is the page's one <h1>, so demote body h1s to h2 for a correct heading
  // outline (and so they pick up the subheading style).
  const bodyHtml = (article.content ?? "").replace(/<(\/?)h1(?=[\s>])/gi, "<$1h2");
  const edited = new Date(article.dateModified).getTime() - new Date(article.datePublished).getTime() > 24 * 3600 * 1000;

  const catSlug = article.categorySlug ?? categoryToSlug(article.category);
  const articleUrl = `${SITE_URL}/article/${slug}`;
  const imageUrl = article.image
    || `${SITE_URL}/api/og?title=${encodeURIComponent(article.title)}&category=${encodeURIComponent(article.category)}&type=article`;
  const author = getAuthorBySlug(article.authorSlug) ?? getDefaultAuthor();
  const authorUrl = `${SITE_URL}/author/${article.authorSlug}`;
  const authorHasPhoto = authorPhotoExists(author);

  // NewsArticle + BreadcrumbList — combined @graph for this page
  const pageSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "NewsArticle",
        "@id": `${articleUrl}#article`,
        headline: article.title.slice(0, 110),
        description: article.excerpt,
        url: articleUrl,
        datePublished: article.datePublished,
        dateModified: article.dateModified,
        author: {
          "@type": "Person",
          "@id": `${authorUrl}#person`,
          name: article.author,
          url: authorUrl,
          ...(authorHasPhoto ? { image: `${SITE_URL}${author.photo}` } : {}),
        },
        publisher: {
          "@id": `${SITE_URL}/#organization`,
        },
        image: [
          {
            "@type": "ImageObject",
            url: imageUrl,
            ...(article.image && article.imageWidth
              ? { width: article.imageWidth, height: article.imageHeight }
              : { width: 1200, height: 630 }),
          },
        ],
        mainEntityOfPage: {
          "@type": "WebPage",
          "@id": articleUrl,
        },
        articleSection: article.category,
        isPartOf: { "@id": `${SITE_URL}/#website` },
        inLanguage: "en-US",
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home",           item: SITE_URL },
          { "@type": "ListItem", position: 2, name: article.category, item: `${SITE_URL}/category/${catSlug}` },
          { "@type": "ListItem", position: 3, name: article.title,    item: articleUrl },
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
      <ReadingProgressBar targetId="article-content" />
      <main className="text-white">
        <article id="article-content" className="mx-auto max-w-7xl px-4 pb-4 pt-5 sm:pt-8 lg:px-8">
          {/* ── Headline block ── */}
          <header className="mx-auto max-w-3xl">
            <nav aria-label="Breadcrumb">
              <ol className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500">
                <li><Link href="/" className="hover:text-zinc-300">Home</Link></li>
                <li aria-hidden className="select-none">/</li>
                <li>
                  <Link href={`/category/${catSlug}`} className="pill relative transition-colors after:absolute after:-inset-y-2.5 after:inset-x-0 hover:bg-[#f59e0b]">
                    {article.category}
                  </Link>
                </li>
              </ol>
            </nav>

            <h1 className="mt-3 text-[1.875rem] leading-[1.12] text-white sm:text-[2.5rem] lg:text-[2.875rem]">
              {article.title}
            </h1>
            {article.excerpt && <p className="dek mt-3 text-lg sm:mt-4 sm:text-xl">{displayExcerpt(article.excerpt)}</p>}

            <div className="mt-5 flex items-center gap-3 border-y border-rule py-3">
              {authorHasPhoto && (
                <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full">
                  <Image src={author.photo} alt="" fill sizes="36px" className="object-cover" />
                </div>
              )}
              <div className="min-w-0 text-[0.8125rem] leading-snug">
                <p className="text-zinc-300">
                  By{" "}
                  <Link href={`/author/${article.authorSlug}`} className="font-semibold text-white hover:text-amber-300">
                    {article.author}
                  </Link>
                </p>
                <p className="text-zinc-500">
                  <time dateTime={article.datePublished}>{article.publishedAt}</time>
                  {edited && (
                    <>
                      <span aria-hidden> · </span>
                      Updated <time dateTime={article.dateModified}>{shortDate(article.dateModified)}</time>
                    </>
                  )}
                  <span aria-hidden> · </span>
                  {article.readingTime}
                </p>
              </div>
            </div>

            <ShareSection title={article.title} url={articleUrl} className="mt-4" />
          </header>

          {/* ── Lead image ── */}
          {article.image && (
            <figure className="mx-auto mt-6 max-w-4xl sm:mt-8">
              <div className="relative aspect-video w-full overflow-hidden rounded-[2px] bg-zinc-900">
                <Image
                  src={article.image}
                  alt={article.imageAlt || article.title}
                  fill
                  className="object-cover"
                  sizes="(max-width: 896px) 100vw, 896px"
                  quality={90}
                  priority
                />
              </div>
            </figure>
          )}

          {/* ── Body: ~68 characters per line ── */}
          {article.content ? (
            <div className="prose-fd mx-auto mt-8 max-w-[680px] sm:mt-10" dangerouslySetInnerHTML={{ __html: bodyHtml }} />
          ) : (
            <div className="prose-fd mx-auto mt-8 max-w-[680px]">
              <p>Content not available.</p>
            </div>
          )}

          <div className="mx-auto max-w-[680px]">

            {/* ── About the author ── */}
            <aside aria-label="About the author" className="mt-10 flex gap-4 border-t border-rule pt-6">
              {authorHasPhoto ? (
                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full">
                  <Image src={author.photo} alt={author.name} fill sizes="56px" className="object-cover" />
                </div>
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-zinc-900 font-serif text-lg font-semibold text-amber-200 ring-1 ring-rule">
                  {article.author.slice(0, 1)}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white">
                  <Link href={`/author/${author.slug}`} className="hover:text-amber-300">{author.name}</Link>
                  <span className="font-normal text-zinc-500"> · {author.jobTitle}</span>
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">{author.bio}</p>
                <Link href={`/author/${author.slug}`} className="mt-2 inline-block text-[0.8125rem] font-medium text-amber-300 hover:text-amber-200">
                  View profile <span aria-hidden>→</span>
                </Link>
              </div>
            </aside>
          </div>
        </article>

        <div className="mx-auto max-w-7xl px-4 lg:px-8">
          {relatedStories.length > 0 && (
            <section className="mt-14">
              <SectionHeader title={`More in ${article.category}`} href={`/category/${catSlug}`} hrefLabel="All stories" />
              <div className="grid gap-5 sm:grid-cols-2 sm:gap-x-6 sm:gap-y-8 lg:grid-cols-4">
                {relatedStories.map((item) => (
                  <ArticleCard key={item.slug} article={item} showExcerpt={false} compactOnMobile imageSizes="(max-width: 1024px) 50vw, 300px" />
                ))}
              </div>
            </section>
          )}

          {moreStories.length > 0 && (
            <section className="mt-12">
              <SectionHeader title="Latest from Fena Daily" href="/" hrefLabel="Home" />
              <div className="grid gap-x-10 md:grid-cols-2">
                <div>
                  {moreStories.slice(0, 2).map((item) => <StoryRow key={item.slug} article={item} />)}
                </div>
                <div className="border-t border-rule pt-4 md:border-t-0 md:pt-0">
                  {moreStories.slice(2).map((item) => <StoryRow key={item.slug} article={item} />)}
                </div>
              </div>
            </section>
          )}
        </div>
      </main>
    </>
  );
}
