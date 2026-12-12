import Link from "next/link";

/**
 * Section heading set on a strong top rule, newspaper style. `eyebrow` is
 * kept for existing callers: when there's no `title`, it becomes the heading.
 */
export function SectionHeader({
  eyebrow,
  title,
  href,
  hrefLabel = "View all",
  as: Tag = "h2",
}: {
  eyebrow?: string;
  title?: string;
  href?: string;
  hrefLabel?: string;
  as?: "h2" | "h3";
}) {
  const heading = title ?? eyebrow ?? "";
  return (
    <div className="section-rule">
      <Tag className="text-xl leading-tight text-white sm:text-[1.375rem]">{heading}</Tag>
      {href && (
        <Link href={href} className="inline-flex min-h-10 shrink-0 items-center text-[0.8125rem] font-medium text-zinc-400 transition-colors hover:text-amber-300">
          {hrefLabel} <span aria-hidden>→</span>
        </Link>
      )}
    </div>
  );
}
