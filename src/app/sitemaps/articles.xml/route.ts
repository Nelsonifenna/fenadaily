import { buildSitemapSections, renderUrlset, SITEMAP_SITE_URL } from "@/lib/sitemap";
import { submitRecentArticlesToIndexNow } from "@/lib/indexnow";

export const revalidate = 300;

export async function GET() {
  const sections = await buildSitemapSections("articles");
  await submitRecentArticlesToIndexNow(sections.articles, SITEMAP_SITE_URL);
  return renderUrlset(sections.articles);
}
