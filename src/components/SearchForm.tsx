"use client";

import { useId } from "react";

const SearchIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.3-4.3" />
  </svg>
);

export function SearchForm({
  defaultValue = "",
  compact = false,
}: {
  defaultValue?: string;
  compact?: boolean;
}) {
  const uid = useId();

  return (
    <form action="/search" role="search" className={compact ? "w-full" : "mt-2 w-full max-w-xl"}>
      <label htmlFor={`${uid}-q`} className="sr-only">
        Search articles
      </label>
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-zinc-500">
          <SearchIcon />
        </span>
        <input
          id={`${uid}-q`}
          name="q"
          type="search"
          defaultValue={defaultValue}
          placeholder="Search articles, topics, people…"
          autoComplete="off"
          className="w-full rounded-[3px] border border-zinc-500 bg-ink-raised py-2.5 pl-10 pr-12 text-base sm:text-sm text-white placeholder:text-zinc-500 focus:border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-300/50"
        />
        <button
          type="submit"
          aria-label="Search"
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-zinc-400 transition-colors hover:text-amber-300"
        >
          <SearchIcon />
        </button>
      </div>
    </form>
  );
}
