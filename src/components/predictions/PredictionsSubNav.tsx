"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { label: "Today", href: "/predictions" },
  { label: "Accumulators", href: "/predictions/accumulators" },
  { label: "Singles", href: "/predictions/singles" },
  { label: "Results", href: "/predictions/results" },
  { label: "Archive", href: "/predictions/archive" },
];

export function PredictionsSubNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Predictions" className="-mx-4 mb-6 overflow-x-auto border-b border-white/10 px-4 pb-3 scrollbar-none sm:mx-0 sm:px-0">
      <ul className="flex min-w-max items-center gap-1.5">
        {LINKS.map(({ label, href }) => {
          const active = pathname === href;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-10 items-center rounded-full px-4 text-sm font-medium transition-colors ${
                  active ? "bg-amber-400/15 text-amber-300 ring-1 ring-amber-400/30" : "text-zinc-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                {label}
              </Link>
            </li>
          );
        })}
        <li className="ml-1 border-l border-white/10 pl-2.5">
          <Link href="/football" className="inline-flex min-h-10 items-center rounded-full px-3 text-sm text-zinc-500 transition-colors hover:text-zinc-200">
            Live scores →
          </Link>
        </li>
      </ul>
    </nav>
  );
}
