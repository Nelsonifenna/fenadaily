import Link from "next/link";
import { COMPETITIONS } from "@/football/competitions";

const LINKS = [
  { label: "Overview", href: "/football" },
  { label: "Live Now", href: "/football/live" },
  { label: "Today", href: "/football/today" },
  { label: "Predictions", href: "/predictions" },
];

export function FootballSubNav() {
  return (
    <div className="scrollbar-none scroll-fade-x -mx-4 mb-6 flex items-center gap-x-5 overflow-x-auto border-b border-rule px-4 pr-12 sm:mx-0 sm:pl-0 lg:flex-wrap lg:overflow-visible lg:pr-0">
      {LINKS.map(({ label, href }) => (
        <Link
          key={href}
          href={href}
          className="shrink-0 border-b-2 border-transparent py-2.5 text-sm font-medium text-zinc-200 transition-colors hover:border-gold-rule hover:text-white"
        >
          {label}
        </Link>
      ))}
      <span className="h-4 w-px shrink-0 bg-rule-strong" aria-hidden />
      {COMPETITIONS.map(({ slug, name }) => (
        <Link
          key={slug}
          href={`/football/competition/${slug}`}
          className="shrink-0 border-b-2 border-transparent py-2.5 text-sm text-zinc-400 transition-colors hover:border-gold-rule hover:text-white"
        >
          {name}
        </Link>
      ))}
    </div>
  );
}
