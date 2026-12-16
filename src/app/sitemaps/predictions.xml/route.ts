import { buildSitemapSections, renderUrlset } from "@/lib/sitemap";

export const revalidate = 300;

export async function GET() {
  const sections = await buildSitemapSections("predictions");
  return renderUrlset(sections.predictions);
}
