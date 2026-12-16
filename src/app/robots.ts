import type { MetadataRoute } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.fenadaily.com";

// Search and answer crawlers for AI assistants. Each named group repeats
// the wildcard rules below, because a crawler that matches its own group
// does not also inherit the wildcard group. This changes nothing about
// what may be crawled: /api/ stays disallowed for every crawler, and
// /api/og stays crawlable for rich previews.
const AI_SEARCH_CRAWLERS = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "meta-webindexer",
  "Meta-ExternalAgent",
  "Amazonbot",
  "Google-Extended",
  "Applebot-Extended",
];

// General search engine crawlers, named for the same reason.
const SEARCH_CRAWLERS = [
  "Googlebot",
  "Googlebot-News",
  "Bingbot",
  "Applebot",
  "DuckDuckBot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        // /api/og must be crawlable. Google needs it to fetch OG images for
        // Discover and rich previews. The more-specific /api/og allow overrides
        // the broader /api/ disallow per Google's longest-match rule.
        allow: ["/", "/api/og"],
        disallow: ["/api/"],
      },
      {
        userAgent: AI_SEARCH_CRAWLERS,
        allow: ["/", "/api/og"],
        disallow: ["/api/"],
      },
      {
        userAgent: SEARCH_CRAWLERS,
        allow: ["/", "/api/og"],
        disallow: ["/api/"],
      },
    ],
    sitemap: [
      `${SITE_URL}/sitemap.xml`,
      `${SITE_URL}/sitemaps/articles.xml`,
      `${SITE_URL}/feed.xml`,
    ],
    host: SITE_URL,
  };
}
