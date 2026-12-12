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
    <nav aria-label="Predictions" className="sm:[mask-image:none] scroll-fade-x -mx-4 mb-6 overflow-x-auto border-b border-rule px-4 scrollbar-none sm:mx-0 sm:pl-0">
      <ul className="flex min-w-max items-center gap-5 pr-12 lg:pr-0">
        {LINKS.map(({ label, href }) => {
          const active = pathname === href;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`-mb-px inline-flex min-h-11 items-center border-b-2 text-sm font-medium transition-colors ${
                  active ? "border-gold-rule font-semibold text-white" : "border-transparent text-zinc-400 hover:border-gold-rule hover:text-white"
                }`}
              >
                {label}
              </Link>
            </li>
          );
        })}
        <li className="ml-auto pl-4">
          <Link href="/football" className="inline-flex min-h-11 items-center text-sm font-medium text-zinc-500 transition-colors hover:text-amber-200">
            Live scores →
          </Link>
        </li>
      </ul>
    </nav>
  );
}
