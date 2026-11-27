import Link from "next/link";
import { SocialLinks } from "@/components/SocialLinks";
import { NewsletterForm } from "@/components/NewsletterForm";
import { CATEGORIES } from "@/lib/categories";

const publicationLinks = [
  { label: "About Us",         href: "/about" },
  { label: "Football",         href: "/football" },
  { label: "Predictions",      href: "/predictions" },
  { label: "Authors",          href: "/authors" },
  { label: "Search",           href: "/search" },
  { label: "Contact Us",       href: "/contact" },
  { label: "Editorial Policy", href: "/editorial-policy" },
];

const legalLinks = [
  { label: "Privacy Policy",      href: "/privacy-policy" },
  { label: "Cookie Policy",       href: "/cookie-policy" },
  { label: "Terms & Conditions",  href: "/terms-and-conditions" },
  { label: "Disclaimer",          href: "/disclaimer" },
  { label: "Affiliate Disclosure", href: "/affiliate-disclosure" },
  { label: "Responsible Gambling", href: "/predictions/responsible-gambling" },
];

const categoryLinks = CATEGORIES.map(({ label, slug }) => ({ label, href: `/category/${slug}` }));

export function Footer() {
  return (
    <footer className="border-t border-white/10 bg-slate-950">
      {/* Newsletter band */}
      <div className="border-b border-white/10 bg-gradient-to-br from-amber-400/[0.06] via-transparent to-transparent">
        <div className="mx-auto max-w-7xl px-4 py-10 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-md">
              <span className="text-xs uppercase tracking-[0.4em] text-amber-300 font-semibold">Newsletter</span>
              <h2 className="mt-2 text-xl font-bold text-white sm:text-2xl">
                Get Fena Daily in your inbox
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
                Top stories across AI, Football, Crypto, Business, Music, and Politics: once a day, free, no spam.
              </p>
            </div>
            <div className="w-full lg:max-w-sm">
              <NewsletterForm />
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-12 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1fr]">

          {/* Brand */}
          <div className="sm:col-span-2 lg:col-span-1">
            <Link href="/">
              <p className="text-xl font-bold tracking-tight text-white">Fena Daily</p>
            </Link>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-zinc-400">
              Independent insights on business, technology, AI, finance, personal growth, and the ideas shaping our world.
            </p>
            <p className="mt-3 text-xs italic text-zinc-500">
              Knowledge for curious, ambitious people.
            </p>
            <SocialLinks className="mt-5" />
          </div>

          {/* Publication */}
          <div>
            <p className="mb-4 text-[10px] font-medium uppercase tracking-[0.35em] text-zinc-500">
              Publication
            </p>
            <ul className="space-y-2.5">
              {publicationLinks.map(({ label, href }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="text-sm text-zinc-400 transition-colors hover:text-amber-300"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Topics */}
          <div>
            <p className="mb-4 text-[10px] font-medium uppercase tracking-[0.35em] text-zinc-500">
              Topics
            </p>
            <ul className="space-y-2.5">
              {categoryLinks.map(({ label, href }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="text-sm text-zinc-400 transition-colors hover:text-amber-300"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal */}
          <div>
            <p className="mb-4 text-[10px] font-medium uppercase tracking-[0.35em] text-zinc-500">
              Legal
            </p>
            <ul className="space-y-2.5">
              {legalLinks.map(({ label, href }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="text-sm text-zinc-400 transition-colors hover:text-amber-300"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-10 flex flex-col gap-3 border-t border-white/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-zinc-500">
            © {new Date().getFullYear()} Fena Daily. All rights reserved.
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <Link
              href="/privacy-policy"
              className="text-xs text-zinc-500 transition-colors hover:text-zinc-300"
            >
              Privacy Policy
            </Link>
            <Link
              href="/terms-and-conditions"
              className="text-xs text-zinc-500 transition-colors hover:text-zinc-300"
            >
              Terms & Conditions
            </Link>
            <Link
              href="/cookie-policy"
              className="text-xs text-zinc-500 transition-colors hover:text-zinc-300"
            >
              Cookie Policy
            </Link>
            <Link
              href="/contact"
              className="text-xs text-zinc-500 transition-colors hover:text-zinc-300"
            >
              Contact
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
