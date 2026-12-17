/**
 * WordPress REST API Integration — fenadaily.com
 *
 * IMPORTANT: WORDPRESS_URL must point to the WordPress installation directly,
 * NOT to the Vercel/Next.js deployment domain. If both share the same domain
 * (e.g. fenadaily.com serves Next.js), WordPress must be accessible at a
 * separate URL — e.g. cms.fenadaily.com or the hosting provider's direct URL.
 */

import sanitizeHtml from "sanitize-html";
import { decode } from "he";
import { CATEGORIES } from "./categories";
import { resolveAuthorSlug, getAuthorBySlug, getDefaultAuthor } from "./authors";

const WORDPRESS_URL = (process.env.WORDPRESS_URL ?? "https://cms.fenadaily.com").replace(/\/+$/, "");
export const WP_API = `${WORDPRESS_URL}/wp-json/wp/v2`;

// Transient WordPress failure must not be cached as empty/404. At runtime
// this throws so ISR keeps the last good page; at build time callers
// degrade so a CMS hiccup cannot fail a deploy.
export class WordPressUnavailableError extends Error {}
function isBuildPhase(): boolean {
  return process.env.NEXT_PHASE === "phase-production-build";
}

// When a WordPress site is copied to a new domain (e.g. fenadaily.com →
// cms.fenadaily.com via Hostinger's Copy Website), the database retains the
// original siteurl. Media source_url values therefore still reference the old
// domain. These hosts point to the Next.js frontend on Vercel — not to the
// WordPress file system — so image requests against them return 404.
// normalizeMediaUrl / normalizeContentHtml rewrite those stale references to
// the active CMS hostname so images resolve correctly without requiring a
// WordPress database search-replace.
const CMS_HOSTNAME    = new URL(WORDPRESS_URL).hostname;
const LEGACY_WP_HOSTS = ["fenadaily.com", "www.fenadaily.com"];

export function normalizeMediaUrl(url: string): string {
  if (!url) return url;
  try {
    const parsed = new URL(url);
    if (LEGACY_WP_HOSTS.includes(parsed.hostname) && parsed.pathname.startsWith("/wp-content/")) {
      return url.replace(`//${parsed.hostname}/`, `//${CMS_HOSTNAME}/`);
    }
  } catch { /* not a valid URL */ }
  return url;
}

export function normalizeContentHtml(html: string): string {
  if (!html) return html;
  let out = html;
  for (const host of LEGACY_WP_HOSTS) {
    out = out.replaceAll(`https://${host}/wp-content/`, `https://${CMS_HOSTNAME}/wp-content/`);
  }
  return out;
}

// Article HTML comes from the WordPress REST API and is rendered with
// dangerouslySetInnerHTML. Sanitize it server-side so a compromised CMS
// account, vulnerable plugin, or malicious contributor can't inject
// stored XSS (<script>, event handlers, javascript: URLs, etc.) into
// pages served to every visitor and to Googlebot.
const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    "p", "br", "hr", "span", "div",
    "h1", "h2", "h3", "h4", "h5", "h6",
    "strong", "b", "em", "i", "u", "s", "mark", "small", "sub", "sup",
    "a", "blockquote", "q", "cite", "code", "pre",
    "ul", "ol", "li", "dl", "dt", "dd",
    "table", "thead", "tbody", "tfoot", "tr", "th", "td",
    "figure", "figcaption", "img", "picture", "source",
    "iframe",
  ],
  allowedAttributes: {
    a:       ["href", "title", "rel", "target"],
    img:     ["src", "srcset", "sizes", "alt", "title", "width", "height", "loading", "decoding"],
    source:  ["src", "srcset", "sizes", "type", "media"],
    iframe:  ["src", "title", "width", "height", "allow", "allowfullscreen", "frameborder"],
    "*":     ["class", "id"],
  },
  allowedIframeHostnames: ["www.youtube.com", "player.vimeo.com", "www.youtube-nocookie.com"],
  allowedSchemes: ["http", "https", "mailto"],
  allowedSchemesByTag: { img: ["http", "https", "data"] },
  transformTags: {
    // Same-site links must stay followable and in-tab: blanket nofollow was
    // cancelling every in-body internal link (59 across the article set).
    a: (tagName, attribs) => {
      const href = attribs.href ?? "";
      const internal =
        (href.startsWith("/") && !href.startsWith("//") && !href.startsWith("/\\")) ||
        href.startsWith("#") ||
        /^https?:\/\/(www\.)?fenadaily\.com(\/|$)/i.test(href);
      if (internal) {
        const rest = { ...attribs };
        delete rest.rel;
        delete rest.target;
        return { tagName, attribs: rest };
      }
      return {
        tagName,
        attribs: { ...attribs, rel: "noopener noreferrer nofollow" },
      };
    },
    // In-body images ship without dimensions from WordPress; lazy/async at
    // least keeps them off the critical path and reduces layout shift cost.
    img: (tagName, attribs) => ({
      tagName,
      attribs: { ...attribs, loading: "lazy", decoding: "async" },
    }),
  },
};

export function sanitizeContentHtml(html: string): string {
  if (!html) return html;
  return sanitizeHtml(html, SANITIZE_OPTIONS);
}

// 5m: this fetch cache caps the effective ISR window of every page that
// lists or shows posts. There is no publish webhook in use, so this window
// is what bounds how long a newly published article can stay invisible
// (including a slug lookup that returned empty before the article existed).
// Five minutes keeps that bound short; re-renders only happen when a page
// is actually requested after the window lapses, and every fetch here is
// a small fields-limited WordPress request, so the CPU cost stays low.
const REVALIDATE_POSTS = 300;
const REVALIDATE_PAGES = 3600;
const REVALIDATE_CATS  = 3600;

// Cache tags for every WordPress fetch. revalidatePath alone does not purge
// the fetch data cache, so without tags the publish webhook could refresh
// /sitemap.xml and the homepage while they still re-rendered from WordPress
// responses cached up to an hour earlier. The webhook now calls
// revalidateTag on these, which is what makes a publish show up at once.
export const WP_POSTS_TAG = "wordpress-posts";
export const WP_PAGES_TAG = "wordpress-pages";
export const WP_CATS_TAG  = "wordpress-categories";

// Discovery surfaces (sitemaps, feed) fetch with cache: "no-store" and
// rely on the route's CDN s-maxage alone. Stacking a 300s fetch data
// cache under a 300s route cache did not bound staleness at five
// minutes: Next serves a stale fetch entry while it revalidates in the
// background, so a regenerating sitemap could bake that old response
// into a brand new route copy (observed 2026-12-17, Age 0 sitemap still
// stopping at 2026-12-14, hiding three new articles from Google). One
// cache layer cannot disagree with itself, and one small fields-limited
// request per CDN window is cheap for the CMS.

// Headers added to every WordPress API request.
// A realistic User-Agent is required — WAFs and CDNs block headless fetches
// with no User-Agent or with known-bot identifiers.
const WP_HEADERS = {
  "User-Agent": "Mozilla/5.0 (compatible; FenaDaily/1.0; +https://fenadaily.com/)",
  "Accept":     "application/json",
} as const;

// List and single post queries ask only for fields mapPost reads. The
// default post object also carries guid, link, meta and plugin fields,
// which WordPress must build and serialize on every cache miss. On a
// small shared host that wasted PHP work is real CPU, and these queries
// regenerate every five minutes across many pages.
const POST_FIELDS =
  "slug,date,date_gmt,modified,modified_gmt,sticky,featured,title,excerpt,content,_links,_embedded";

export async function wpFetch(url: string, init: RequestInit = {}): Promise<Response> {
  return fetch(url, {
    signal: AbortSignal.timeout(8000),
    ...init,
    redirect: "follow",
    headers: { ...WP_HEADERS, ...(init.headers as Record<string, string> | undefined) },
  });
}

// ── Raw API shapes ─────────────────────────────────────────────────────────

type WPTerm    = { id: number; name: string; slug: string };
type WPMedia   = { source_url: string; alt_text?: string; media_details?: { width?: number; height?: number } };
type WPAuthor  = { name: string };

type WPRawPost = {
  slug:     string;
  date:     string;
  date_gmt?: string;
  modified: string;
  modified_gmt?: string;
  sticky:   boolean;
  featured: boolean;
  title:   { rendered: string };
  excerpt: { rendered: string };
  content: { rendered: string };
  _embedded?: {
    author?:             WPAuthor[];
    "wp:featuredmedia"?: WPMedia[];
    "wp:term"?:          WPTerm[][];
  };
};

type WPRawCategory = {
  id:          number;
  slug:        string;
  name:        string;
  description: string;
  count:       number;
};

type WPRawPage = {
  id:      number;
  slug:    string;
  title:   { rendered: string };
  content: { rendered: string };
  excerpt: { rendered: string };
};

// ── Helpers ────────────────────────────────────────────────────────────────

function calculateReadingTime(text: string): string {
  return `${Math.ceil(text.split(/\s+/).length / 200)} min read`;
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, "");
}

// WordPress's REST API returns title/excerpt text HTML-entity-encoded
// (e.g. "&#8217;" for a right single quote, "&amp;" for "&"). Titles and
// excerpts are rendered as plain React text (not dangerouslySetInnerHTML),
// so without decoding, entities show up literally instead of the
// punctuation they represent. Strip any markup first, then decode.
export function decodeWpText(html: string): string {
  return decode(stripHtml(html ?? "")).trim();
}

function extractCategorySlug(post: WPRawPost): string {
  const terms = post._embedded?.["wp:term"];
  if (Array.isArray(terms) && Array.isArray(terms[0]) && terms[0].length > 0) {
    return terms[0][0].slug ?? "general";
  }
  return "general";
}

function extractCategoryName(post: WPRawPost): string {
  const terms = post._embedded?.["wp:term"];
  if (Array.isArray(terms) && Array.isArray(terms[0]) && terms[0].length > 0) {
    return decodeWpText(terms[0][0].name);
  }
  return "General";
}

function truncateAtWord(text: string, max = 155): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 80 ? cut.slice(0, lastSpace) : cut).trimEnd();
}

function mapPost(post: WPRawPost, full = true) {
  // Every article is attributed via the author registry (src/lib/authors.ts),
  // never WordPress's raw author field directly — this is what migrates
  // every existing post (and defaults every future one) to the resolved
  // author without editing WordPress, and guarantees a placeholder like
  // "Admin" can never surface on a public page.
  const rawAuthor = decodeWpText(post._embedded?.author?.[0]?.name ?? "");
  const authorSlug = resolveAuthorSlug(rawAuthor);
  const author = getAuthorBySlug(authorSlug) ?? getDefaultAuthor();
  return {
    slug:          post.slug,
    title:         decodeWpText(post.title?.rendered ?? ""),
    excerpt:       truncateAtWord(decodeWpText(post.excerpt?.rendered ?? "")),
    category:      extractCategoryName(post),
    categorySlug:  extractCategorySlug(post),
    readingTime:   calculateReadingTime(post.content?.rendered ?? ""),
    author:        author.name,
    authorSlug:    author.slug,
    // WordPress `date` is site-local with no timezone; Google Discover and
    // structured data need an unambiguous instant, so prefer the GMT fields.
    datePublished: post.date_gmt ? `${post.date_gmt}Z` : post.date,
    dateModified:  post.modified_gmt ? `${post.modified_gmt}Z` : (post.modified ?? post.date),
    publishedAt:   new Date(post.date).toLocaleDateString("en-US", {
      year: "numeric", month: "long", day: "numeric",
    }),
    featured:  post.featured ?? false,
    trending:  post.sticky   ?? false,
    image:     normalizeMediaUrl(post._embedded?.["wp:featuredmedia"]?.[0]?.source_url ?? ""),
    imageAlt:  decodeWpText(post._embedded?.["wp:featuredmedia"]?.[0]?.alt_text ?? ""),
    imageWidth:  post._embedded?.["wp:featuredmedia"]?.[0]?.media_details?.width ?? 0,
    imageHeight: post._embedded?.["wp:featuredmedia"]?.[0]?.media_details?.height ?? 0,
    // List/card queries never display the body. Sanitising 24-100 full
    // bodies per regeneration was the largest render-CPU cost on the site;
    // only the single-article query pays for it.
    content:   full ? sanitizeContentHtml(normalizeContentHtml(post.content?.rendered ?? "")) : "",
  };
}

// ── Posts ──────────────────────────────────────────────────────────────────

export async function getAllPosts(limit = 20, options: { fresh?: boolean } = {}) {
  // One shared cache entry for every "latest posts" caller (homepage 40,
  // feed 30, article rail 7, featured fallback 1). Distinct per_page
  // values used to mean distinct WordPress queries on every regeneration.
  const fetchLimit = limit > 40 ? 100 : 40;
  const url = `${WP_API}/posts?per_page=${fetchLimit}&_fields=${POST_FIELDS}&_embed=author,wp:featuredmedia,wp:term&orderby=date&order=desc`;
  try {
    const res = await wpFetch(url, options.fresh ? { cache: "no-store" } : { next: { revalidate: REVALIDATE_POSTS, tags: [WP_POSTS_TAG] } });
    if (!res.ok) throw new WordPressUnavailableError(`getAllPosts ${res.status}`);
    const posts: WPRawPost[] = await res.json();
    if (!Array.isArray(posts)) throw new WordPressUnavailableError("getAllPosts invalid response");
    // Sort by publish date here, not only in the WordPress query, so a
    // sticky post can never displace newer articles from Latest lists.
    return posts
      .map((post) => mapPost(post, false))
      .sort((a, b) => new Date(b.datePublished).getTime() - new Date(a.datePublished).getTime())
      .slice(0, limit);
  } catch (err) {
    console.error(`[wp] getAllPosts fetch error — URL: ${url}`, err);
    if (isBuildPhase()) return [];
    throw err instanceof WordPressUnavailableError ? err : new WordPressUnavailableError("getAllPosts failed");
  }
}

// Used by the sitemap only. getAllPosts(limit) is a single request capped at
// WordPress's own per_page ceiling of 100, fine for pages that intentionally
// want just "the latest N" (homepage, category listings), but the sitemap
// needs every published post regardless of how many there are. This walks
// every page WordPress reports via X-WP-TotalPages so a post never silently
// drops out of the sitemap purely because the site passed 100 articles.
//
// The request asks WordPress only for the fields the sitemap uses. It used
// to download every post body and run it through the HTML sanitizer via
// mapPost, which was wasted work on every five minute sitemap regeneration
// and exactly the kind of CPU load this site has already been paused for.
//
// Failures throw instead of returning an empty list. An empty list would
// replace the last good sitemap with one missing every article; throwing
// lets ISR keep serving the last good copy until WordPress recovers. The
// sitemap route still tolerates failure during a production build, so a
// WordPress outage cannot block a deploy.
export async function getAllPostsForSitemap() {
  const perPage = 100;
  const baseUrl =
    `${WP_API}/posts?per_page=${perPage}` +
    `&_fields=slug,date_gmt,modified_gmt,_links,_embedded` +
    `&_embed=wp:featuredmedia,wp:term&orderby=date&order=desc`;

  const fetchPage = async (page: number) => {
    const res = await wpFetch(`${baseUrl}&page=${page}`, { cache: "no-store" });
    if (!res.ok) {
      throw new Error(
        `[wp] getAllPostsForSitemap page ${page} failed: ${res.status} ${res.statusText}`
      );
    }
    return res;
  };

  const firstRes = await fetchPage(1);
  const firstPage: WPRawPost[] = await firstRes.json();
  const allPosts: WPRawPost[] = Array.isArray(firstPage) ? [...firstPage] : [];

  // Safety cap (50 pages = up to 5,000 posts) guards against an endless
  // loop if WordPress ever reports a bogus X-WP-TotalPages value.
  const totalPages = Math.min(Number(firstRes.headers.get("X-WP-TotalPages")) || 1, 50);

  if (totalPages > 1) {
    const remainingPages = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) => i + 2).map(fetchPage)
    );
    for (const res of remainingPages) {
      const pagePosts: WPRawPost[] = await res.json();
      if (Array.isArray(pagePosts)) allPosts.push(...pagePosts);
    }
  }

  return allPosts
    .filter((post) => Boolean(post.slug))
    .map((post) => ({
      slug: post.slug,
      dateModified: post.modified_gmt
        ? `${post.modified_gmt}Z`
        : (post.modified ?? post.date),
      image: normalizeMediaUrl(
        post._embedded?.["wp:featuredmedia"]?.[0]?.source_url ?? ""
      ),
      categorySlugs: (post._embedded?.["wp:term"]?.[0] ?? []).map((term) => term.slug),
    }));
}

// Slug-only listing for article generateStaticParams. Uses _fields so the
// build-time request stays tiny (no post bodies to download or sanitize),
// and returns [] on any failure so a WordPress outage can never break the
// build — articles then simply render on first request as before.
export async function getAllPostSlugs(): Promise<string[]> {
  const perPage = 100;
  const baseUrl = `${WP_API}/posts?per_page=${perPage}&_fields=slug&orderby=date&order=desc`;

  try {
    const firstRes = await wpFetch(`${baseUrl}&page=1`, { next: { revalidate: REVALIDATE_POSTS, tags: [WP_POSTS_TAG] } });
    if (!firstRes.ok) return [];

    const firstPage: { slug?: string }[] = await firstRes.json();
    const slugs: string[] = Array.isArray(firstPage)
      ? firstPage.map((p) => p.slug).filter((s): s is string => Boolean(s))
      : [];

    const totalPages = Math.min(Number(firstRes.headers.get("X-WP-TotalPages")) || 1, 50);
    if (totalPages > 1) {
      const remainingPages = await Promise.all(
        Array.from({ length: totalPages - 1 }, (_, i) => i + 2).map((page) =>
          wpFetch(`${baseUrl}&page=${page}`, { next: { revalidate: REVALIDATE_POSTS, tags: [WP_POSTS_TAG] } })
        )
      );
      for (const res of remainingPages) {
        if (!res.ok) continue;
        const pagePosts: { slug?: string }[] = await res.json();
        if (Array.isArray(pagePosts)) {
          slugs.push(...pagePosts.map((p) => p.slug).filter((s): s is string => Boolean(s)));
        }
      }
    }

    return slugs;
  } catch {
    return [];
  }
}

export async function getFeaturedPosts(limit = 3) {
  const url = `${WP_API}/posts?sticky=true&per_page=${limit}&_fields=${POST_FIELDS}&_embed=author,wp:featuredmedia,wp:term`;
  try {
    const res = await wpFetch(url, { next: { revalidate: REVALIDATE_POSTS, tags: [WP_POSTS_TAG] } });
    if (!res.ok) {
      console.error(`[wp] getFeaturedPosts failed — ${res.status} ${res.statusText} — URL: ${url}`);
      return [];
    }
    const posts: WPRawPost[] = await res.json();
    if (!Array.isArray(posts) || posts.length === 0) return [];
    return posts.map((p) => ({ ...mapPost(p, false), featured: true }));
  } catch (err) {
    console.error(`[wp] getFeaturedPosts fetch error — URL: ${url}`, err);
    return [];
  }
}

export async function getPostBySlug(slug: string) {
  const url = `${WP_API}/posts?slug=${encodeURIComponent(slug)}&_fields=${POST_FIELDS}&_embed=author,wp:featuredmedia,wp:term`;
  try {
    const res = await wpFetch(url, { next: { revalidate: REVALIDATE_POSTS, tags: [WP_POSTS_TAG] } });
    if (!res.ok) throw new WordPressUnavailableError(`getPostBySlug ${res.status}`);
    const posts: WPRawPost[] = await res.json();
    if (!Array.isArray(posts)) throw new WordPressUnavailableError("getPostBySlug invalid response");
    if (posts.length === 0) return null; // provider-confirmed absence: genuine 404
    return mapPost(posts[0]);
  } catch (err) {
    console.error(`[wp] getPostBySlug("${slug}") fetch error — URL: ${url}`, err);
    if (isBuildPhase()) return null;
    throw err instanceof WordPressUnavailableError ? err : new WordPressUnavailableError("getPostBySlug failed");
  }
}

export async function searchPosts(query: string, limit = 20) {
  // Normalise so "AI", " ai " and "ai" share one cached WordPress query
  // instead of three. Unique bot queries still reach WordPress, but
  // repeat and case-variant searches no longer multiply CMS load.
  const trimmed = query.trim().toLowerCase().replace(/\s+/g, " ");
  if (!trimmed) return [];
  const url = `${WP_API}/posts?search=${encodeURIComponent(trimmed)}&per_page=24&_fields=${POST_FIELDS}&_embed=author,wp:featuredmedia,wp:term&orderby=relevance`;
  try {
    const res = await wpFetch(url, { next: { revalidate: REVALIDATE_POSTS, tags: [WP_POSTS_TAG] } });
    if (!res.ok) {
      console.error(`[wp] searchPosts("${trimmed}") failed — ${res.status} ${res.statusText} — URL: ${url}`);
      return [];
    }
    const posts: WPRawPost[] = await res.json();
    return Array.isArray(posts) ? posts.slice(0, limit).map((post) => mapPost(post, false)) : [];
  } catch (err) {
    console.error(`[wp] searchPosts("${trimmed}") fetch error — URL: ${url}`, err);
    return [];
  }
}

export async function getPostsByCategory(categorySlug: string, limit = 20) {
  const catUrl = `${WP_API}/categories?slug=${encodeURIComponent(categorySlug)}&_fields=id,slug,name,description,count`;
  try {
    const catRes = await wpFetch(catUrl, { next: { revalidate: REVALIDATE_CATS, tags: [WP_CATS_TAG] } });
    if (!catRes.ok) throw new WordPressUnavailableError(`category lookup ${catRes.status}`);
    const cats: WPRawCategory[] = await catRes.json();
    if (!Array.isArray(cats)) throw new WordPressUnavailableError("category lookup invalid response");
    if (cats.length === 0) return [];

    const catId = cats[0].id;
    // Shared cache entry per category: metadata (1), related rail (4),
    // more-from-category (5) and the category page (24) previously ran
    // four separate WordPress queries for the same category.
    const fetchLimit = limit > 24 ? limit : 24;
    const url = `${WP_API}/posts?categories=${catId}&per_page=${fetchLimit}&_fields=${POST_FIELDS}&_embed=author,wp:featuredmedia,wp:term&orderby=date&order=desc`;
    const res = await wpFetch(url, { next: { revalidate: REVALIDATE_POSTS, tags: [WP_POSTS_TAG] } });
    if (!res.ok) throw new WordPressUnavailableError(`getPostsByCategory ${res.status}`);
    const posts: WPRawPost[] = await res.json();
    if (!Array.isArray(posts)) throw new WordPressUnavailableError("getPostsByCategory invalid response");
    return posts.slice(0, limit).map((post) => mapPost(post, false));
  } catch (err) {
    if (isBuildPhase()) return [];
    throw err instanceof WordPressUnavailableError ? err : new WordPressUnavailableError("getPostsByCategory failed");
  }
}

// ── Categories ─────────────────────────────────────────────────────────────

export type WPCategory = {
  slug:        string;
  name:        string;
  description: string;
  count:       number;
};

export async function getAllCategories(): Promise<WPCategory[]> {
  const url = `${WP_API}/categories?per_page=100&hide_empty=false&_fields=id,slug,name,description,count`;
  try {
    const res = await wpFetch(url, { next: { revalidate: REVALIDATE_CATS, tags: [WP_CATS_TAG] } });
    if (!res.ok) {
      console.error(`[wp] getAllCategories failed — ${res.status} — URL: ${url}`);
      return [];
    }
    const cats: WPRawCategory[] = await res.json();
    return Array.isArray(cats)
      ? cats.map((c) => ({
          slug:        c.slug,
          name:        decodeWpText(c.name),
          description: decodeWpText(c.description ?? ""),
          count:       c.count ?? 0,
        }))
      : [];
  } catch (err) {
    console.error(`[wp] getAllCategories fetch error — URL: ${url}`, err);
    return [];
  }
}

export type CategoryHighlight = {
  label:       string;
  slug:        string;
  count:       number;
  description: string;
};

export async function getCategoryHighlights(): Promise<CategoryHighlight[]> {
  const wpCats = await getAllCategories();
  return CATEGORIES.map(({ label, slug }) => {
    const match = wpCats.find((c) => c.slug === slug);
    return {
      label,
      slug,
      count:       match?.count       ?? 0,
      description: match?.description ?? "",
    };
  });
}

// ── Pages ──────────────────────────────────────────────────────────────────

export type WPPage = {
  id:      number;
  slug:    string;
  title:   string;
  content: string;
  excerpt: string;
};

export async function getPageBySlug(slug: string): Promise<WPPage | null> {
  const url = `${WP_API}/pages?slug=${encodeURIComponent(slug)}&_fields=id,slug,title,content,excerpt`;
  try {
    const res = await wpFetch(url, { next: { revalidate: REVALIDATE_PAGES, tags: [WP_PAGES_TAG] } });
    if (!res.ok) {
      console.error(`[wp] getPageBySlug("${slug}") failed — ${res.status} — URL: ${url}`);
      return null;
    }
    const pages: WPRawPage[] = await res.json();
    if (!Array.isArray(pages) || pages.length === 0) return null;
    const p = pages[0];
    return {
      id:      p.id,
      slug:    p.slug,
      title:   decodeWpText(p.title?.rendered ?? ""),
      content: p.content?.rendered ?? "",
      excerpt: decodeWpText(p.excerpt?.rendered ?? ""),
    };
  } catch (err) {
    console.error(`[wp] getPageBySlug("${slug}") fetch error — URL: ${url}`, err);
    return null;
  }
}
