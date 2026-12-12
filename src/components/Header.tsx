"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useRef, useEffect } from "react";
import { NewsletterForm } from "@/components/NewsletterForm";
import { SearchForm } from "@/components/SearchForm";
import { ThemeToggle } from "@/components/ThemeToggle";
import { CATEGORIES } from "@/lib/categories";

const SearchIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="11" cy="11" r="7.5" />
    <path d="m20.5 20.5-4.2-4.2" />
  </svg>
);

const primaryLinks = [
  { label: "Home", href: "/" },
  { label: "Football", href: "/football" },
  { label: "Predictions", href: "/predictions" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

const categoryLinks = CATEGORIES.map(({ label, slug }) => ({ label, href: `/category/${slug}` }));

const ICON_BUTTON =
  "flex h-10 w-10 items-center justify-center rounded-md text-zinc-300 transition-colors hover:bg-zinc-900 hover:text-white";

const POPOVER = "absolute right-0 top-[calc(100%+8px)] z-50 w-80 rounded-xl border border-rule bg-ink-raised p-4 shadow-[0_16px_40px_-16px_rgba(60,48,20,0.35)]";

export function Header() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [subscribeOpen, setSubscribeOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  // Close menus on route change. Adjusting state during render (rather than
  // in an effect) avoids the extra commit + flash an effect-based reset
  // would cause — React's recommended pattern for derived resets.
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setSubscribeOpen(false);
    setSearchOpen(false);
    setMenuOpen(false);
  }

  // Close popovers on outside click
  useEffect(() => {
    if (!subscribeOpen && !searchOpen) return;
    function handle(e: MouseEvent) {
      if (subscribeOpen && dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setSubscribeOpen(false);
      if (searchOpen && searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchOpen(false);
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [subscribeOpen, searchOpen]);

  // Close everything on Escape
  useEffect(() => {
    if (!subscribeOpen && !searchOpen && !menuOpen) return;
    function handle(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setSubscribeOpen(false);
        setSearchOpen(false);
        setMenuOpen(false);
      }
    }
    document.addEventListener("keydown", handle);
    return () => document.removeEventListener("keydown", handle);
  }, [subscribeOpen, searchOpen, menuOpen]);

  function isActive(href: string) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-rule bg-ink">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-6 px-4 lg:h-16 lg:px-8">
          {/* Wordmark */}
          <Link href="/" className="shrink-0 font-serif text-[1.5rem] font-semibold leading-none tracking-[-0.02em] text-white lg:text-[1.75rem]" aria-label="Fena Daily — home">
            Fena Daily<span className="text-[#f59e0b]" aria-hidden>.</span>
          </Link>

          {/* Desktop sections */}
          <nav aria-label="Primary" className="hidden flex-1 md:block">
            <ul className="flex items-center gap-1">
              {primaryLinks.slice(1).map(({ label, href }) => (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={isActive(href) ? "page" : undefined}
                    className={`relative px-2.5 py-2 text-sm font-medium transition-colors ${
                      isActive(href) ? "text-white after:absolute after:inset-x-2.5 after:-bottom-[13px] after:h-0.5 after:bg-amber-400 lg:after:-bottom-[17px]" : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="ml-auto flex items-center gap-1">
            {/* Search (desktop popover) */}
            <div className="relative hidden md:block" ref={searchRef}>
              <button
                type="button"
                onClick={() => setSearchOpen((o) => !o)}
                aria-expanded={searchOpen}
                aria-haspopup="dialog"
                aria-label="Search"
                className={ICON_BUTTON}
              >
                <SearchIcon />
              </button>
              {searchOpen && (
                <div role="dialog" aria-label="Search Fena Daily" className={POPOVER}>
                  <SearchForm compact />
                </div>
              )}
            </div>

            {/* Subscribe */}
            <div className="relative hidden md:block" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setSubscribeOpen((o) => !o)}
                aria-expanded={subscribeOpen}
                aria-haspopup="dialog"
                className="ml-1 rounded-full bg-amber-400 px-3.5 py-2 text-[0.8125rem] font-semibold text-slate-950 transition-colors hover:bg-[#f59e0b]"
              >
                Subscribe
              </button>
              {subscribeOpen && (
                <div role="dialog" aria-label="Subscribe to the newsletter" className={POPOVER}>
                  <p className="font-serif text-lg text-white">The Fena Daily newsletter</p>
                  <p className="mt-1 text-[0.8125rem] leading-relaxed text-zinc-400">
                    The day&apos;s most useful stories across AI, football, crypto and more. Free, once a day.
                  </p>
                  <NewsletterForm stacked />
                </div>
              )}
            </div>

            <ThemeToggle />

            {/* Mobile: search link + menu */}
            <Link href="/search" className={`${ICON_BUTTON} md:hidden`} aria-label="Search">
              <SearchIcon />
            </Link>
            <button
              type="button"
              className={`${ICON_BUTTON} md:hidden`}
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
            >
              <span className="relative block h-3.5 w-5" aria-hidden>
                <span className={`absolute left-0 h-[1.5px] w-5 rounded bg-current transition-transform duration-200 ${menuOpen ? "top-1.5 rotate-45" : "top-0"}`} />
                <span className={`absolute left-0 top-1.5 h-[1.5px] w-5 rounded bg-current transition-opacity duration-150 ${menuOpen ? "opacity-0" : ""}`} />
                <span className={`absolute left-0 h-[1.5px] w-5 rounded bg-current transition-transform duration-200 ${menuOpen ? "top-1.5 -rotate-45" : "top-3"}`} />
              </span>
            </button>
          </div>
        </div>

        {/* ── Mobile menu ── */}
        {menuOpen && (
          <div id="mobile-menu" className="max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-t border-rule bg-ink md:hidden">
            <div className="px-4 pb-8 pt-4">
              <SearchForm compact />

              <nav aria-label="Sections" className="mt-5">
                <ul className="divide-y divide-rule border-y border-rule">
                  {primaryLinks.map(({ label, href }) => (
                    <li key={href}>
                      <Link
                        href={href}
                        onClick={() => setMenuOpen(false)}
                        aria-current={isActive(href) ? "page" : undefined}
                        className={`flex items-center justify-between py-3 font-serif text-xl ${isActive(href) ? "text-amber-300" : "text-white"}`}
                      >
                        {label}
                        <span aria-hidden className="font-sans text-sm text-zinc-600">→</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>

              <p className="kicker mt-6 text-zinc-500">Topics</p>
              <ul className="mt-2 grid grid-cols-2 gap-x-4">
                {categoryLinks.map(({ label, href }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      onClick={() => setMenuOpen(false)}
                      className={`flex min-h-11 items-center text-[0.9375rem] ${isActive(href) ? "text-amber-300" : "text-zinc-300"}`}
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>

              <div className="mt-6 border-t border-rule pt-5">
                <p className="font-serif text-lg text-white">The Fena Daily newsletter</p>
                <p className="mt-1 text-[0.8125rem] text-zinc-400">Free, once a day.</p>
                <NewsletterForm stacked />
              </div>
            </div>
          </div>
        )}
      </header>

      {/* ── Topics strip (scrolls away; horizontally scrollable on phones) ── */}
      <nav aria-label="Topics" className="border-b border-rule">
        <ul className="scrollbar-none scroll-fade-x mx-auto flex max-w-7xl items-center gap-5 overflow-x-auto px-4 pr-12 lg:px-8">
          {categoryLinks.map(({ label, href }) => (
            <li key={href} className="shrink-0">
              <Link
                href={href}
                aria-current={isActive(href) ? "page" : undefined}
                className={`block border-b-2 py-2.5 text-[0.8125rem] transition-colors ${
                  isActive(href) ? "border-amber-400 text-white" : "border-transparent text-zinc-400 hover:text-white"
                }`}
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
