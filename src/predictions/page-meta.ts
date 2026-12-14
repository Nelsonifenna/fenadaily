import type { Metadata } from "next";
import { SITE_URL } from "./urls";

/**
 * Metadata for the Predictions hub/listing pages. `indexable: false` is
 * used while a listing has no content (so empty hubs never get indexed as
 * thin pages) and for every filtered/paginated query-string variant.
 */
export function hubMetadata({
  path,
  title,
  description,
  ogTitle,
  indexable,
}: {
  path: string;
  title: string;
  description: string;
  ogTitle?: string;
  indexable: boolean;
}): Metadata {
  const url = `${SITE_URL}${path}`;
  const image = `/api/og?title=${encodeURIComponent(ogTitle ?? title)}&category=${encodeURIComponent("Predictions")}&type=category`;
  return {
    title,
    description,
    alternates: { canonical: url, types: { "application/rss+xml": [{ url: "/feed.xml", title: "Fena Daily" }] } },
    ...(indexable ? {} : { robots: { index: false, follow: true } }),
    openGraph: {
      type: "website",
      url,
      siteName: "Fena Daily",
      title: `${title} | Fena Daily`,
      description,
      images: [{ url: image, width: 1200, height: 630, alt: ogTitle ?? title }],
      locale: "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | Fena Daily`,
      description,
      images: [image],
      site: "@fenadaily",
    },
  };
}

export function breadcrumbSchema(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: `${SITE_URL}${item.path}`,
    })),
  };
}
