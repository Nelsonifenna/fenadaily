// Sitemap sections are split so search engines can crawl and report on
// articles separately from football match and prediction URLs. On a small
// site the match set outnumbers articles, and one mixed sitemap lets that
// churn dilute article discovery. The index at /sitemap.xml points here.
import { getAllPostsForSitemap } from "@/lib/wordpress";
import { CATEGORIES } from "@/lib/categories";
import { AUTHORS } from "@/lib/authors";
import { getSitemapMatches } from "@/football/content";
import { COMPETITIONS } from "@/football/competitions";
import { getAllPredictions } from "@/predictions/data";
import { isAccumulator, isIndexable, isSingle } from "@/predictions/logic";
import { orFallback } from "@/lib/degrade";

export type SitemapEntry = {
  url: string;
  lastModified?: Date;
  changeFrequency?: string;
  priority?: number;
  images?: string[];
};

export const SITEMAP_SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.fenadaily.com";

const STATIC_ROUTES: SitemapEntry[] = [
  {
    url: SITEMAP_SITE_URL,
    changeFrequency: "daily",
    priority: 1,
  },
  {
    url: `${SITEMAP_SITE_URL}/about`,
    lastModified: new Date("2026-12-14"),
    changeFrequency: "monthly",
    priority: 0.6,
  },
  {
    url: `${SITEMAP_SITE_URL}/contact`,
    lastModified: new Date("2026-12-14"),
    changeFrequency: "monthly",
    priority: 0.5,
  },
  {
    url: `${SITEMAP_SITE_URL}/authors`,
    lastModified: new Date("2026-12-14"),
    changeFrequency: "monthly",
    priority: 0.5,
  },
  {
    url: `${SITEMAP_SITE_URL}/editorial-policy`,
    lastModified: new Date("2026-12-14"),
    changeFrequency: "yearly",
    priority: 0.4,
  },
  {
    url: `${SITEMAP_SITE_URL}/privacy-policy`,
    lastModified: new Date("2026-12-14"),
    changeFrequency: "yearly",
    priority: 0.3,
  },
  {
    url: `${SITEMAP_SITE_URL}/cookie-policy`,
    lastModified: new Date("2026-12-14"),
    changeFrequency: "yearly",
    priority: 0.3,
  },
  {
    url: `${SITEMAP_SITE_URL}/terms-and-conditions`,
    lastModified: new Date("2026-12-14"),
    changeFrequency: "yearly",
    priority: 0.3,
  },
  {
    url: `${SITEMAP_SITE_URL}/disclaimer`,
    lastModified: new Date("2026-12-14"),
    changeFrequency: "yearly",
    priority: 0.3,
  },
  {
    url: `${SITEMAP_SITE_URL}/affiliate-disclosure`,
    lastModified: new Date("2026-12-14"),
    changeFrequency: "yearly",
    priority: 0.3,
  },
  {
    url: `${SITEMAP_SITE_URL}/football`,
    changeFrequency: "hourly",
    priority: 0.8,
  },
  {
    url: `${SITEMAP_SITE_URL}/football/live`,
    changeFrequency: "always",
    priority: 0.6,
  },
  {
    url: `${SITEMAP_SITE_URL}/football/today`,
    changeFrequency: "hourly",
    priority: 0.7,
  },
];

const CATEGORY_ROUTES: SitemapEntry[] = CATEGORIES.map(({ slug }) => ({
  url: `${SITEMAP_SITE_URL}/category/${slug}`,
  changeFrequency: "daily" as const,
  priority: 0.8,
}));

const AUTHOR_ROUTES: SitemapEntry[] = AUTHORS.map(({ slug }) => ({
  url: `${SITEMAP_SITE_URL}/author/${slug}`,
  changeFrequency: "weekly" as const,
  priority: 0.6,
}));

// Football module — isolated feature, see src/football/. Its own data layer
// (getSitemapMatches) already handles a missing/unreachable provider by
// returning an empty array, so this can never break sitemap generation for
// the rest of the site.
const FOOTBALL_COMPETITION_ROUTES: SitemapEntry[] = COMPETITIONS.map(({ slug }) => ({
  url: `${SITEMAP_SITE_URL}/football/competition/${slug}`,
  changeFrequency: "daily" as const,
  priority: 0.6,
}));

export type SitemapSection = "articles" | "pages" | "football" | "predictions";

// Each child sitemap builds only its own section. Building every section
// for every child coupled them together again: a WordPress outage would
// fail the pages, football and predictions sitemaps too, and every child
// regeneration hit the CMS and football provider unnecessarily.
export async function buildSitemapSections(section?: SitemapSection): Promise<{ articles: SitemapEntry[]; pages: SitemapEntry[]; football: SitemapEntry[]; predictions: SitemapEntry[]; newestArticle?: Date }> {
  let articleRoutes: SitemapEntry[] = [];
  let categoryRoutes: SitemapEntry[] = CATEGORY_ROUTES;
  let authorRoutes: SitemapEntry[] = AUTHOR_ROUTES;
  let footballMatchRoutes: SitemapEntry[] = [];
  let newestArticle: Date | undefined;

  if (!section || section === "articles") try {
    // Paginates through every published post (see getAllPostsForSitemap),
    // not just the most recent 100, and uses each post's real modified date
    // rather than the moment the sitemap happened to regenerate — Google
    // uses lastmod to judge whether a URL actually changed since its last
    // crawl, so a value that's always "now" is misleading rather than helpful.
    const posts = await getAllPostsForSitemap();
    // getAllPostsForSitemap returns [] on a WordPress fetch failure
    // rather than throwing. The site always has published articles, so
    // an empty result at runtime means WordPress is unreachable: throw
    // so ISR keeps serving the last good sitemap instead of caching one
    // with every article missing.
    if (posts.length === 0 && process.env.NEXT_PHASE !== "phase-production-build") {
      throw new Error("[sitemap] no posts returned from WordPress");
    }
    // Category/author lastmod from the newest real post, and empty
    // categories are omitted: a sitemap that submits noindex or
    // always-"now" URLs teaches Google to ignore its lastmod values.
    newestArticle = posts.length ? new Date(Math.max(...posts.map((post) => new Date(post.dateModified).getTime()))) : undefined;
    const newestOverall = posts.length
      ? new Date(Math.max(...posts.map((post) => new Date(post.dateModified).getTime())))
      : undefined;
    categoryRoutes = CATEGORIES.flatMap(({ slug }) => {
      const inCategory = posts.filter((post) => post.categorySlugs.includes(slug));
      if (inCategory.length === 0) return [];
      return [{
        url: `${SITEMAP_SITE_URL}/category/${slug}`,
        lastModified: new Date(Math.max(...inCategory.map((post) => new Date(post.dateModified).getTime()))),
        changeFrequency: "daily",
        priority: 0.8,
      }];
    });
    authorRoutes = AUTHORS.map(({ slug }) => ({
      url: `${SITEMAP_SITE_URL}/author/${slug}`,
      ...(newestOverall ? { lastModified: newestOverall } : {}),
      changeFrequency: "weekly",
      priority: 0.6,
    }));
    articleRoutes = posts.map((post) => ({
      url: `${SITEMAP_SITE_URL}/article/${post.slug}`,
      lastModified: new Date(post.dateModified),
      changeFrequency: "weekly" as const,
      priority: 0.7,
      ...(post.image ? { images: [post.image] } : {}),
    }));
  } catch (err) {
    // During a production build, a WordPress outage must not block the
    // deploy, so the sitemap generates without articles and fills in on
    // the next regeneration. At runtime the error is rethrown instead, so
    // ISR keeps serving the last good sitemap rather than replacing it
    // with one missing every article.
    if (process.env.NEXT_PHASE !== "phase-production-build") throw err;
    console.error("[sitemap] WordPress unreachable at build time", err);
  }

  // Football provider failure must never block the whole sitemap:
  // getSitemapMatches throws on transient provider trouble, and an
  // uncaught throw here made ISR keep serving the last good sitemap
  // for many hours (Age passed 19 hours on 2026-12-15), hiding new
  // articles from Google. Degrade to no match URLs for this
  // regeneration instead; articles, categories and static routes
  // still refresh, and the next regeneration retries the provider.
  const matches = !section || section === "football" ? await orFallback(getSitemapMatches, [], "sitemap football matches") : [];
  const now = new Date();
  footballMatchRoutes = matches.map((m) => ({
    url: `${SITEMAP_SITE_URL}/football/watch/${m.slug}`,
    // Future fixtures have no real modification time; omit lastmod rather
    // than stamping generation time, which teaches crawlers to ignore it.
    ...(new Date(m.kickoff).getTime() <= now.getTime()
      ? { lastModified: new Date(m.kickoff) }
      : {}),
    changeFrequency: "daily" as const,
    priority: 0.65,
  }));

  // Predictions — hubs are only listed once they have content (they're
  // noindex while empty), and individual predictions only when they carry
  // real selections/analysis (see isIndexable). Filtered/paginated archive
  // variants are deliberately never listed.
  // The predictions child itself is strict: degrading to [] there
  // would cache an empty sitemap as a successful 200. Throwing lets
  // stale-if-error serve the last good copy until WordPress recovers.
  const predictions = section === "predictions"
    ? await getAllPredictions({ fresh: true, settle: false, strict: true })
    : !section
      ? await orFallback(() => getAllPredictions({ fresh: true, settle: false }), [], "sitemap predictions")
      : [];
  const predictionRoutes: SitemapEntry[] = [];
  if (predictions.length > 0) {
    const newest = new Date(Math.max(...predictions.map((p) => new Date(p.dateModified).getTime())));
    const hubs: { path: string; show: boolean; priority: number }[] = [
      { path: "/predictions", show: true, priority: 0.9 },
      { path: "/predictions/accumulators", show: predictions.some(isAccumulator), priority: 0.7 },
      { path: "/predictions/singles", show: predictions.some(isSingle), priority: 0.7 },
      { path: "/predictions/results", show: predictions.some((p) => p.selections.length > 0), priority: 0.6 },
      { path: "/predictions/archive", show: true, priority: 0.5 },
    ];
    for (const h of hubs) {
      if (h.show) predictionRoutes.push({ url: `${SITEMAP_SITE_URL}${h.path}`, lastModified: newest, changeFrequency: "daily", priority: h.priority });
    }
    predictionRoutes.push({ url: `${SITEMAP_SITE_URL}/predictions/responsible-gambling`, lastModified: new Date("2026-11-27"), changeFrequency: "yearly", priority: 0.3 });
    for (const p of predictions) {
      if (!isIndexable(p)) continue;
      predictionRoutes.push({
        url: `${SITEMAP_SITE_URL}/predictions/${p.slug}`,
        lastModified: new Date(p.dateModified),
        changeFrequency: "daily",
        priority: 0.7,
      });
    }
  }

  const homepage = STATIC_ROUTES[0];
  const footballHubs = STATIC_ROUTES.filter((r) => r.url.includes("/football"));
  const staticPages = STATIC_ROUTES.slice(1).filter((r) => !r.url.includes("/football"));
  return {
    articles: [
      { ...homepage, ...(newestArticle ? { lastModified: newestArticle } : {}) },
      ...articleRoutes,
      ...categoryRoutes,
      ...authorRoutes,
    ],
    pages: staticPages,
    football: [...footballHubs, ...FOOTBALL_COMPETITION_ROUTES, ...footballMatchRoutes],
    predictions: predictionRoutes,
    newestArticle,
  };
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

// No stale-while-revalidate on discovery surfaces: after the 300s CDN
// window lapses, the CDN must revalidate before serving, or the first
// crawler through could still receive the previous sitemap copy and
// miss new articles. stale-if-error stays, so a WordPress outage can
// still serve the last good copy instead of an error.
export function renderUrlset(entries: SitemapEntry[]): Response {
  const seen = new Set<string>();
  const urls = entries
    .filter((entry) => (seen.has(entry.url) ? false : (seen.add(entry.url), true)))
    .map((entry) => {
      const parts = [`    <loc>${escapeXml(entry.url)}</loc>`];
      if (entry.lastModified && !Number.isNaN(entry.lastModified.getTime())) parts.push(`    <lastmod>${entry.lastModified.toISOString()}</lastmod>`);
      if (entry.changeFrequency) parts.push(`    <changefreq>${entry.changeFrequency}</changefreq>`);
      if (entry.priority !== undefined) parts.push(`    <priority>${entry.priority}</priority>`);
      for (const image of entry.images ?? []) {
        parts.push(`    <image:image><image:loc>${escapeXml(image)}</image:loc></image:image>`);
      }
      return `  <url>\n${parts.join("\n")}\n  </url>`;
    })
    .join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls}\n</urlset>`;
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=300, stale-if-error=86400",
    },
  });
}

export const CHILD_SITEMAPS = [
  "/sitemaps/articles.xml",
  "/sitemaps/pages.xml",
  "/sitemaps/football.xml",
  "/sitemaps/predictions.xml",
] as const;

export async function renderSitemapIndex(): Promise<Response> {
  // Real lastmod per child, so Google can tell articles.xml changed
  // without refetching everything on faith. Every lookup degrades to
  // "no lastmod" on failure: the index itself must never go down with
  // WordPress, and the football provider is not consulted at all (its
  // match window rolls at UTC midnight, which is when that child
  // genuinely changes).
  const [posts, predictions] = await Promise.all([
    orFallback(getAllPostsForSitemap, [], "sitemap index articles"),
    orFallback(() => getAllPredictions({ fresh: true, settle: false }), [], "sitemap index predictions"),
  ]);
  const newest = (dates: string[]) =>
    dates.length ? new Date(Math.max(...dates.map((d) => new Date(d).getTime()))) : undefined;
  const now = new Date();
  const lastmod: Record<(typeof CHILD_SITEMAPS)[number], Date | undefined> = {
    "/sitemaps/articles.xml": newest(posts.map((post) => post.dateModified)),
    "/sitemaps/pages.xml": newest(
      STATIC_ROUTES.flatMap((r) => (r.lastModified ? [r.lastModified.toISOString()] : [])),
    ),
    "/sitemaps/football.xml": new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())),
    "/sitemaps/predictions.xml": newest(predictions.map((p) => p.dateModified)),
  };
  const items = CHILD_SITEMAPS.map((path) => {
    const date = lastmod[path];
    const mod = date && !Number.isNaN(date.getTime()) ? `\n    <lastmod>${date.toISOString()}</lastmod>` : "";
    return `  <sitemap>\n    <loc>${escapeXml(SITEMAP_SITE_URL + path)}</loc>${mod}\n  </sitemap>`;
  }).join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items}\n</sitemapindex>`;
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=300, stale-if-error=86400",
    },
  });
}
