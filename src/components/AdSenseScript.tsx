"use client";

import { usePathname } from "next/navigation";

// AdSense must never run on token-bearing or form pages: third-party
// script in the page could read confirmation/unsubscribe tokens and
// email addresses from the URL.
const EXCLUDED = ["/newsletter/confirm", "/unsubscribe", "/contact", "/search"];

export function AdSenseScript() {
  const pathname = usePathname();
  if (pathname && EXCLUDED.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;
  return (
    <script
      async
      src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6138950676801278"
      crossOrigin="anonymous"
    />
  );
}
