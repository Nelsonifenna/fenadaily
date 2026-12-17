import { getAllPosts } from "@/lib/wordpress";

// RSS feed of the latest articles. Freshness signal for readers, feed
// readers and aggregators; this five minute window matches the
// underlying WordPress post fetch cache, so a newly published article
// appears in the feed within about five minutes with no webhook.
export const revalidate = 300;

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.fenadaily.com";

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export async function GET() {
  // Fresh fetch, CDN cache only: same stale-bake fix as the sitemaps.
  const posts = await getAllPosts(30, { fresh: true });
  // An empty result means the WordPress fetch failed (the site always
  // has published articles). Throw so ISR keeps serving the last good
  // feed instead of caching an empty one.
  if (posts.length === 0 && process.env.NEXT_PHASE !== "phase-production-build") {
    throw new Error("[feed] no posts returned from WordPress");
  }
  const items = posts
    .map((post) => {
      const url = `${SITE_URL}/article/${post.slug}`;
      const pubDate = new Date(post.datePublished).toUTCString();
      const media = post.image
        ? `\n      <media:content url="${escapeXml(post.image)}" medium="image" />`
        : "";
      return `    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <description>${escapeXml(post.excerpt)}</description>
      <category>${escapeXml(post.category)}</category>
      <pubDate>${pubDate}</pubDate>${media}
    </item>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>Fena Daily</title>
    <link>${SITE_URL}</link>
    <description>Independent coverage of AI, Football, Crypto, Business, Technology, Politics, and Personal Growth.</description>
    <language>en-us</language>
    <atom:link href="${SITE_URL}/feed.xml" rel="self" type="application/rss+xml" />
    <atom:link href="https://pubsubhubbub.appspot.com/" rel="hub" />
    <lastBuildDate>${posts[0] ? new Date(posts[0].dateModified).toUTCString() : new Date().toUTCString()}</lastBuildDate>
    <ttl>5</ttl>
${items}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=600, stale-if-error=86400",
    },
  });
}
