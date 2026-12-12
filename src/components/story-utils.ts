import { categoryToSlug } from "@/lib/content";

/** Short date for story metadata, e.g. "24 Jul 2026". */
export function shortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(d);
}

export function categoryHref(category: string): string {
  return `/category/${categoryToSlug(category)}`;
}

/** Shared hover treatment for headline links (underline, no colour shift). */
export const HEADLINE_LINK =
  "decoration-gold-rule/70 decoration-1 underline-offset-4 after:absolute after:inset-0 group-hover:underline group-focus-within:underline";

/**
 * Excerpts arrive hard-cut at 160 characters (src/lib/wordpress.ts). When a
 * cut lands mid-word, trim back to the last whole word and add an ellipsis
 * so decks never end on a fragment.
 */
export function displayExcerpt(text: string): string {
  const trimmed = text.replace(/(?:\.{3}|…)\s*$/, "").trim();
  if (trimmed.length < 120 || /[.!?]$/.test(trimmed)) return trimmed;
  // Prefer ending on a complete sentence over a dangling ellipsis.
  const sentenceEnd = Math.max(trimmed.lastIndexOf(". "), trimmed.lastIndexOf("! "), trimmed.lastIndexOf("? "));
  if (sentenceEnd > 40) return trimmed.slice(0, sentenceEnd + 1);
  const cut = trimmed.slice(0, trimmed.lastIndexOf(" ")).replace(/[\s,;:–-]+$/, "");
  return `${cut}…`;
}
