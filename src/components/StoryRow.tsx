import Link from "next/link";
import Image from "next/image";
import type { Article } from "@/lib/content";
import { HEADLINE_LINK, shortDate } from "./story-utils";

/**
 * Compact story row: text first, small thumbnail on the right (headlines
 * stay left-aligned and scannable). With `rank`, a numbered text-only row.
 * Rows are separated by hairlines; place them in a plain container.
 */
export function StoryRow({ article, rank, showImage = true }: { article: Article; rank?: number; showImage?: boolean }) {
  const ranked = typeof rank === "number";
  return (
    <article className="group relative flex gap-4 border-t border-rule py-4 first:border-t-0 first:pt-0 last:pb-0">
      {ranked && (
        <span aria-hidden className="w-6 shrink-0 font-serif text-2xl leading-none font-semibold text-amber-300">
          {rank}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="kicker">{article.category || "General"}</p>
        <h3 className="mt-1 text-[1.0625rem] leading-snug text-white">
          <Link href={`/article/${article.slug}`} className={HEADLINE_LINK}>
            {article.title}
          </Link>
        </h3>
        <p className="mt-1.5 text-xs text-zinc-500">
          <time dateTime={article.datePublished}>{shortDate(article.datePublished)}</time>
          <span aria-hidden> · </span>
          {article.readingTime}
        </p>
      </div>
      {showImage && !ranked && article.image && (
        <div className="relative aspect-[3/2] w-24 min-[400px]:w-28 shrink-0 self-start overflow-hidden rounded-[2px] bg-zinc-900 sm:w-32">
          <Image src={article.image} alt="" fill className="object-cover object-center" sizes="(max-width: 400px) 96px, (max-width: 640px) 112px, 128px" />
        </div>
      )}
    </article>
  );
}
