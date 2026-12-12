import Link from "next/link";
import Image from "next/image";
import type { Article } from "@/lib/content";
import { categoryHref, displayExcerpt, shortDate } from "./story-utils";

/**
 * Lead story. `layout="stacked"` puts a 16:9 image above the headline
 * (homepage lead); `layout="split"` sets image and text side by side on wide
 * screens (section-page lead).
 */
export function LeadStory({
  article,
  layout = "stacked",
  priority = true,
}: {
  article: Article;
  layout?: "stacked" | "split";
  priority?: boolean;
}) {
  const split = layout === "split";
  return (
    <article className={`card-fd group relative border-t-[3px] border-amber-400 py-6 ${split && article.image ? "grid gap-5 md:grid-cols-[1.4fr_1fr] md:gap-8" : ""}`}>
      {article.image && (
        <div className={`relative aspect-[16/9] w-full overflow-hidden rounded-[2px] bg-zinc-900 ${split ? "" : "mb-4 sm:mb-5"}`}>
          <Image
            src={article.image}
            alt={article.title}
            fill
            priority={priority}
            className="object-cover transition-[filter] duration-300 group-hover:brightness-110"
            sizes={split ? "(max-width: 768px) 100vw, 680px" : "(max-width: 1024px) 100vw, 760px"}
          />
        </div>
      )}
      <div className={split && article.image ? "md:self-center" : ""}>
        <Link href={categoryHref(article.category)} className="pill relative z-10 transition-colors after:absolute after:-inset-y-2.5 after:inset-x-0 hover:bg-[#f59e0b]">
          {article.category}
        </Link>
        <h2 className="mt-3 text-[1.75rem] leading-[1.12] text-white sm:text-[2.25rem] lg:text-[2.5rem]">
          <Link
            href={`/article/${article.slug}`}
            className="decoration-amber-400/60 decoration-2 underline-offset-[6px] after:absolute after:inset-0 group-hover:underline"
          >
            {article.title}
          </Link>
        </h2>
        {article.excerpt && <p className="dek mt-3 text-[1.0625rem] sm:text-lg">{displayExcerpt(article.excerpt)}</p>}
        <p className="mt-3 text-[0.8125rem] text-zinc-400">
          By{" "}
          <Link href={`/author/${article.authorSlug}`} className="relative z-10 font-medium text-zinc-200 hover:text-amber-300">
            {article.author}
          </Link>
          <span aria-hidden className="text-zinc-600"> · </span>
          <time dateTime={article.datePublished}>{shortDate(article.datePublished)}</time>
          <span aria-hidden className="text-zinc-600"> · </span>
          {article.readingTime}
        </p>
      </div>
    </article>
  );
}
