import { after } from "next/server";
import { buildSitemapSections, renderUrlset, SITEMAP_SITE_URL } from "@/lib/sitemap";
import { submitRecentArticlesToIndexNow } from "@/lib/indexnow";

export const revalidate = 300;

export async function GET() {
  const sections = await buildSitemapSections("articles");
  // IndexNow must not slow the sitemap itself: a crawler arriving on a
  // CDN miss should not wait up to three extra seconds for a best
  // effort ping, especially when WordPress is already slow.
  after(async () => {
    await submitRecentArticlesToIndexNow(sections.articles, SITEMAP_SITE_URL);
  });
  return renderUrlset(sections.articles);
}
