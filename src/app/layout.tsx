import type { Metadata, Viewport } from "next";
import { jsonLd } from "@/lib/json-ld";
import { Geist, Geist_Mono, Newsreader } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { SOCIAL_SAME_AS } from "@/lib/social";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  // Only booking codes/code blocks use mono; do not preload it site-wide.
  preload: false,
});

// Editorial serif for headlines and article text. Variable font with an
// optical-size axis, self-hosted by next/font at build time (no request to
// Google at runtime, so the existing CSP needs no change).
const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["opsz"],
  display: "swap",
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.fenadaily.com";
const SITE_NAME = "Fena Daily";
const SITE_DESCRIPTION =
  "Independent coverage of AI, Football, Crypto, Business, Technology, Politics, and Personal Growth.";

const siteSchema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      description: SITE_DESCRIPTION,
      logo: {
        "@type": "ImageObject",
        "@id": `${SITE_URL}/#logo`,
        url: `${SITE_URL}/icon-512.png`,
        width: 512,
        height: 512,
        caption: SITE_NAME,
      },
      sameAs: SOCIAL_SAME_AS,
      contactPoint: {
        "@type": "ContactPoint",
        email: "fenadaily@gmail.com",
        contactType: "editorial",
      },
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: SITE_NAME,
      url: SITE_URL,
      description: SITE_DESCRIPTION,
      publisher: { "@id": `${SITE_URL}/#organization` },
      inLanguage: "en-US",
    },
  ],
};

// Browser chrome matches the paper background in each colour scheme.
// Dark mode follows the device setting unless the visitor toggles it
// (see ThemeToggle); the inline script below applies it before paint.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4efe4" },
    { media: "(prefers-color-scheme: dark)", color: "#171410" },
  ],
  colorScheme: "light dark",
};

// Stored choice wins only if it is exactly "dark"/"light"; anything
// else (missing, corrupted, storage unavailable) falls back to the
// device setting. Browser chrome colour is synced to the applied
// theme, not just the device scheme, so a manual override matches.
const THEME_INIT_SCRIPT = `(function(){var t=null;try{t=localStorage.getItem("fena-theme");}catch(e){}var d=t==="dark"||t==="light"?t==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;if(d){document.documentElement.classList.add("dark");}document.documentElement.style.colorScheme=d?"dark":"light";var m=document.querySelectorAll('meta[name="theme-color"]');for(var i=0;i<m.length;i++){m[i].setAttribute("content",d?"#171410":"#f4efe4");}})();`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),

  title: {
    default: SITE_NAME,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  keywords: ["Fena Daily", "AI", "Football", "Crypto", "Business", "Technology", "Personal Growth"],
  authors: [{ name: "Fena Daily", url: SITE_URL }],
  creator: "Fena Daily",
  publisher: "Fena Daily",

  alternates: {
    canonical: "/",
    types: {
      "application/rss+xml": [{ url: "/feed.xml", title: "Fena Daily" }],
    },
  },

  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },

  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: "/api/og",
        width: 1200,
        height: 630,
        alt: SITE_NAME,
      },
    ],
  },

  twitter: {
    card: "summary_large_image",
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    images: ["/api/og"],
    creator: "@fenadaily",
    site: "@fenadaily",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${newsreader.variable} h-full antialiased`}
    >
      <head>
        {/* Apply the visitor's stored theme, or their device's
            prefers-color-scheme, before first paint (no flash). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        {/*
          Google AdSense site-verification script. Deliberately a plain
          <script> tag, not next/script, next/script's `beforeInteractive`
          strategy (tried first) doesn't render this as a literal tag in
          <head>; in this Next.js version it emits a `self.__next_s.push(...)`
          bootstrap call placed in <body>, which Google's AdSense
          verification crawler does not reliably detect when it scans the
          raw HTML for the exact snippet. A plain <script> here is rendered
          by React exactly where it's written, so it appears verbatim inside
          <head> in the initial server response, matching Google's
          "paste between <head></head>" instruction literally. Only one
          instance exists site-wide, via the root layout. No manual ad
          slots are added here, Auto Ads places units automatically once
          the account is approved.
        */}
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6138950676801278"
          crossOrigin="anonymous"
        />
      </head>
      <body className="flex min-h-full flex-col bg-ink text-white">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd(siteSchema) }}
        />
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-ink focus:px-4 focus:py-2 focus:text-white">
          Skip to content
        </a>
        <Header />
        <div id="main" tabIndex={-1} className="flex-1">{children}</div>
        <Footer />
      </body>
    </html>
  );
}
