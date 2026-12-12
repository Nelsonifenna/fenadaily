import Link from "next/link";
import type { Article } from "@/lib/content";
import { HEADLINE_LINK, shortDate } from "./story-utils";

/** Text-led headline list (no images), separated by hairlines. */
export function HeadlineList({ articles, showKicker = true }: { articles: Article[]; showKicker?: boolean }) {
  return (
    <ul className="divide-y divide-rule">
      {articles.map((a) => (
        <li key={a.slug} className="group relative py-3.5 first:pt-0 last:pb-0">
          {showKicker && <p className="kicker">{a.category || "General"}</p>}
          <h3 className="mt-1 text-[1.0625rem] leading-snug text-white">
            <Link href={`/article/${a.slug}`} className={HEADLINE_LINK}>
              {a.title}
            </Link>
          </h3>
          <p className="mt-1 text-xs text-zinc-500">
            <time dateTime={a.datePublished}>{shortDate(a.datePublished)}</time>
            <span aria-hidden> · </span>
            {a.readingTime}
          </p>
        </li>
      ))}
    </ul>
  );
}
