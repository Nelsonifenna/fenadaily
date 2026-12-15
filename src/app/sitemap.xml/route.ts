import { getAllPostsForSitemap } from "@/lib/wordpress";
import { CATEGORIES } from "@/lib/categories";
import { AUTHORS } from "@/lib/authors";
import { getSitemapMatches } from "@/football/content";
import { COMPETITIONS } from "@/football/competitions";
import { getAllPredictions } from "@/predictions/data";
import { isAccumulator, isIndexable, isSingle } from "@/predictions/logic";
import { orFallback } from "@/lib/degrade";

// This is a route handler, not the sitemap.ts metadata file, on purpose:
// the metadata file's revalidate export did not refresh the live sitemap
// (it stayed at its build-time copy for ~12 hours on 2026-12-14), and no
// publish webhook is in use. Here the CDN caches the response for five
// minutes (s-maxage) and revalidates in the background after that, while
// every underlying fetch is itself cached, so regeneration is light and
// a newly published article appears within about five minutes. The
// revalidate export is required: without it Next prerenders this GET
// route handler once and the s-maxage header alone does not refresh it
// (live Age passed 17 minutes on 2026-12-14).
export const revalidate = 300;

type SitemapEntry = {
  url: string;
  lastModified?: Date;
  changeFrequency?: string;
  priority?: number;
  images?: string[];
};

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.fenadaily.com";

const STATIC_ROUTES: SitemapEntry[] = [
  {
    url: SITE_URL,
    lastModified: new Date("2026-12-14"),
    changeFrequency: "daily",
    priority: 1,
  },
  {
    url: `${SITE_URL}/about`,
    lastModified: new Date("2026-12-14"),
    changeFrequency: "monthly",
    priority: 0.6,
  },
  {
    url: `${SITE_URL}/contact`,
    lastModified: new Date("2026-12-14"),
    changeFrequency: "monthly",
    priority: 0.5,
  },
  {
    url: `${SITE_URL}/authors`,
    lastModified: new Date("2026-12-14"),
    changeFrequency: "monthly",
    priority: 0.5,
  },
  {
    url: `${SITE_URL}/editorial-policy`,
    lastModified: new Date("2026-12-14"),
    changeFrequency: "yearly",
    priority: 0.4,
  },
  {
    url: `${SITE_URL}/privacy-policy`,
    lastModified: new Date("2026-12-14"),
    changeFrequency: "yearly",
    priority: 0.3,
  },
  {
    url: `${SITE_URL}/cookie-policy`,
    lastModified: new Date("2026-12-14"),
    changeFrequency: "yearly",
    priority: 0.3,
  },
  {
    url: `${SITE_URL}/terms-and-conditions`,
    lastModified: new Date("2026-12-14"),
    changeFrequency: "yearly",
    priority: 0.3,
  },
  {
    url: `${SITE_URL}/disclaimer`,
    lastModified: new Date("2026-12-14"),
    changeFrequency: "yearly",
    priority: 0.3,
  },
  {
    url: `${SITE_URL}/affiliate-disclosure`,
    lastModified: new Date("2026-12-14"),
    changeFrequency: "yearly",
    priority: 0.3,
  },
  {
    url: `${SITE_URL}/football`,
    lastModified: new Date("2026-12-14"),
    changeFrequency: "hourly",
    priority: 0.8,
  },
  {
    url: `${SITE_URL}/football/live`,
    lastModified: new Date("2026-12-14"),
    changeFrequency: "always",
    priority: 0.6,
  },
  {
    url: `${SITE_URL}/football/today`,
    lastModified: new Date("2026-12-14"),
    changeFrequency: "hourly",
    priority: 0.7,
  },
];

const CATEGORY_ROUTES: SitemapEntry[] = CATEGORIES.map(({ slug }) => ({
  url: `${SITE_URL}/category/${slug}`,
  changeFrequency: "daily" as const,
  priority: 0.8,
}));

const AUTHOR_ROUTES: SitemapEntry[] = AUTHORS.map(({ slug }) => ({
  url: `${SITE_URL}/author/${slug}`,
  changeFrequency: "weekly" as const,
  priority: 0.6,
}));

// Football module — isolated feature, see src/football/. Its own data layer
// (getSitemapMatches) already handles a missing/unreachable provider by
// returning an empty array, so this can never break sitemap generation for
// the rest of the site.
const FOOTBALL_COMPETITION_ROUTES: SitemapEntry[] = COMPETITIONS.map(({ slug }) => ({
  url: `${SITE_URL}/football/competition/${slug}`,
  changeFrequency: "daily" as const,
  priority: 0.6,
}));

async function buildSitemap(): Promise<SitemapEntry[]> {
  let articleRoutes: SitemapEntry[] = [];
  let categoryRoutes: SitemapEntry[] = CATEGORY_ROUTES;
  let authorRoutes: SitemapEntry[] = AUTHOR_ROUTES;
  let footballMatchRoutes: SitemapEntry[] = [];

  try {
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
    const newestOverall = posts.length
      ? new Date(Math.max(...posts.map((post) => new Date(post.dateModified).getTime())))
      : undefined;
    categoryRoutes = CATEGORIES.flatMap(({ slug }) => {
      const inCategory = posts.filter((post) => post.categorySlugs.includes(slug));
      if (inCategory.length === 0) return [];
      return [{
        url: `${SITE_URL}/category/${slug}`,
        lastModified: new Date(Math.max(...inCategory.map((post) => new Date(post.dateModified).getTime()))),
        changeFrequency: "daily",
        priority: 0.8,
      }];
    });
    authorRoutes = AUTHORS.map(({ slug }) => ({
      url: `${SITE_URL}/author/${slug}`,
      ...(newestOverall ? { lastModified: newestOverall } : {}),
      changeFrequency: "weekly",
      priority: 0.6,
    }));
    articleRoutes = posts.map((post) => ({
      url: `${SITE_URL}/article/${post.slug}`,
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
  const matches = await orFallback(getSitemapMatches, [], "sitemap football matches");
  const now = new Date();
  footballMatchRoutes = matches.map((m) => ({
    url: `${SITE_URL}/football/watch/${m.slug}`,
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
  const predictions = await orFallback(getAllPredictions, [], "sitemap predictions");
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
      if (h.show) predictionRoutes.push({ url: `${SITE_URL}${h.path}`, lastModified: newest, changeFrequency: "daily", priority: h.priority });
    }
    predictionRoutes.push({ url: `${SITE_URL}/predictions/responsible-gambling`, lastModified: new Date("2026-11-27"), changeFrequency: "yearly", priority: 0.3 });
    for (const p of predictions) {
      if (!isIndexable(p)) continue;
      predictionRoutes.push({
        url: `${SITE_URL}/predictions/${p.slug}`,
        lastModified: new Date(p.dateModified),
        changeFrequency: "daily",
        priority: 0.7,
      });
    }
  }

  return [
    ...STATIC_ROUTES,
    ...categoryRoutes,
    ...authorRoutes,
    ...articleRoutes,
    ...FOOTBALL_COMPETITION_ROUTES,
    ...footballMatchRoutes,
    ...predictionRoutes,
  ];
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export async function GET() {
  const entries = await buildSitemap();
  const urls = entries
    .map((entry) => {
      const parts = [`    <loc>${escapeXml(entry.url)}</loc>`];
      if (entry.lastModified) {
        parts.push(`    <lastmod>${entry.lastModified.toISOString()}</lastmod>`);
      }
      if (entry.changeFrequency) {
        parts.push(`    <changefreq>${entry.changeFrequency}</changefreq>`);
      }
      if (entry.priority !== undefined) {
        parts.push(`    <priority>${entry.priority}</priority>`);
      }
      for (const image of entry.images ?? []) {
        parts.push(
          `    <image:image><image:loc>${escapeXml(image)}</image:loc></image:image>`
        );
      }
      return `  <url>\n${parts.join("\n")}\n  </url>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls}\n</urlset>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control":
        "public, max-age=0, s-maxage=300, stale-while-revalidate=600",
    },
  });
}
