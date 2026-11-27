import type { Prediction } from "./types";

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.fenadaily.com").replace(/\/+$/, "");

export const PREDICTIONS_PATH = "/predictions";

/** Canonical public URL — the only URL ever used for sharing. */
export function predictionUrl(slug: string): string {
  return `${SITE_URL}${PREDICTIONS_PATH}/${slug}`;
}

/**
 * Prediction-specific social card. The `v` param changes whenever the
 * prediction is edited, so a settled result or corrected selection busts
 * platform/CDN caches instead of serving a stale card forever.
 */
export function predictionOgImagePath(p: Pick<Prediction, "slug" | "dateModified">): string {
  const v = Math.floor(new Date(p.dateModified).getTime() / 1000).toString(36);
  return `/api/og/prediction/${encodeURIComponent(p.slug)}?v=${v}`;
}

export function predictionOgImageUrl(p: Pick<Prediction, "slug" | "dateModified">): string {
  return `${SITE_URL}${predictionOgImagePath(p)}`;
}
