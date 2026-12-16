import { renderSitemapIndex } from "@/lib/sitemap";

// Route handler, not sitemap.ts metadata: the metadata file did not refresh
// live in December 2026. Five minute ISR matches the child sitemaps.
export const revalidate = 300;

export async function GET() {
  return renderSitemapIndex();
}
