"use client";

import { useSyncExternalStore } from "react";

const STORAGE_KEY = "fena-theme";

const MoonIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
  </svg>
);

const SunIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);

function applyTheme(dark: boolean) {
  const root = document.documentElement;
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";
  // Keep browser chrome in step with a manual override, not only the
  // device scheme the theme-color metas are keyed to.
  document
    .querySelectorAll('meta[name="theme-color"]')
    .forEach((meta) => meta.setAttribute("content", dark ? "#171410" : "#f4efe4"));
}

function storedTheme(): "dark" | "light" | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === "dark" || value === "light" ? value : null;
  } catch {
    return null;
  }
}

/**
 * The `dark` class on <html> is the source of truth: it is set before
 * paint by the inline script in layout.tsx (stored choice, else the
 * device's prefers-color-scheme). This store mirrors it for
 * aria-pressed, and follows live device theme changes until the
 * visitor makes a manual choice.
 */
function subscribe(onChange: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const observer = new MutationObserver(() => {
    // Self-heal: if anything else rewrites the <html> class (e.g.
    // React hydration recovery after a mismatch elsewhere on the
    // page), restore the visitor's stored/system theme.
    const stored = storedTheme();
    const expected = stored ? stored === "dark" : media.matches;
    if (document.documentElement.classList.contains("dark") !== expected) {
      applyTheme(expected);
    }
    onChange();
  });
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  function onSystemChange(e: MediaQueryListEvent) {
    if (storedTheme()) return; // visitor's manual choice wins
    applyTheme(e.matches);
  }
  media.addEventListener("change", onSystemChange);
  // Keep tabs in sync when the visitor toggles in another tab.
  function onStorage(e: StorageEvent) {
    if (e.key !== STORAGE_KEY) return;
    const stored = storedTheme();
    applyTheme(stored ? stored === "dark" : media.matches);
  }
  window.addEventListener("storage", onStorage);
  return () => {
    observer.disconnect();
    media.removeEventListener("change", onSystemChange);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot() {
  return document.documentElement.classList.contains("dark");
}

function getServerSnapshot() {
  return false;
}

/**
 * Dark-mode toggle. Toggling stores the visitor's choice in
 * localStorage, which then overrides the device setting on later
 * visits.
 */
export function ThemeToggle() {
  const dark = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  function toggle() {
    const next = !dark;
    applyTheme(next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? "dark" : "light");
    } catch {
      // Storage unavailable (private mode): theme still applies now.
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={dark}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      className="flex h-10 w-10 items-center justify-center rounded-md text-zinc-300 transition-colors hover:bg-zinc-900 hover:text-white"
    >
      <span className="dark:hidden" aria-hidden>
        <MoonIcon />
      </span>
      <span className="hidden dark:block" aria-hidden>
        <SunIcon />
      </span>
    </button>
  );
}
