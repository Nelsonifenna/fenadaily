import Link from "next/link";
import Image from "next/image";
import type { Article } from "@/lib/content";
import { HEADLINE_LINK, categoryHref, displayExcerpt, shortDate } from "./story-utils";

/**
 * Image-led story. The headline link is stretched over the whole card (a
 * generous tap target) while the category link stays clickable above it.
 * Stories without an image render text-led rather than showing a grey box.
 *
 * `compactOnMobile`: below the sm breakpoint the card becomes a row with a
 * small thumbnail on the right, so a grid of stories doesn't turn into a
 * tall stack of full-width images on phones.
 */
export function ArticleCard({
  article,
  showExcerpt = true,
  compactOnMobile = false,
  headingLevel = 3,
  imageSizes = "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw",
}: {
  article: Article;
  showExcerpt?: boolean;
  compactOnMobile?: boolean;
  headingLevel?: 2 | 3;
  imageSizes?: string;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const c = compactOnMobile;
  return (
    <article className={`card-fd group relative flex py-5 ${c ? "flex-row-reverse items-start gap-4 sm:flex-col sm:gap-0" : "flex-col"}`}>
      {article.image && (
        <div
          className={`relative shrink-0 overflow-hidden rounded-[2px] bg-zinc-900 ${
            c ? "aspect-[3/2] w-24 min-[400px]:w-28 self-start sm:mb-3 sm:w-full" : "mb-3 aspect-[3/2] w-full"
          }`}
        >
          <Image
            src={article.image}
            alt={article.title}
            fill
            className="object-cover object-center transition-[filter] duration-300 group-hover:brightness-110"
            sizes={c ? `(max-width: 400px) 96px, (max-width: 640px) 112px, ${imageSizes}` : imageSizes}
          />
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <Link href={categoryHref(article.category)} className="pill relative z-10 transition-colors after:absolute after:-inset-y-2.5 after:inset-x-0 hover:bg-[#f59e0b]">
          {article.category}
        </Link>
        <Heading className={`mt-2.5 leading-snug text-white ${c ? "text-[1.0625rem] sm:text-xl" : "text-[1.1875rem] sm:text-xl"}`}>
          <Link href={`/article/${article.slug}`} className={HEADLINE_LINK}>
            {article.title}
          </Link>
        </Heading>
        {showExcerpt && article.excerpt && (
          <p className={`mt-2 text-[0.9375rem] leading-relaxed text-zinc-400 ${c ? "hidden sm:line-clamp-3" : "line-clamp-3"}`}>{displayExcerpt(article.excerpt)}</p>
        )}
        <p className="mt-auto pt-2 text-xs text-zinc-500 sm:pt-3">
          <time dateTime={article.datePublished}>{shortDate(article.datePublished)}</time>
          <span aria-hidden> · </span>
          {article.readingTime}
        </p>
      </div>
    </article>
  );
}
