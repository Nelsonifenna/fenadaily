import Link from "next/link";
import { SocialLinks } from "@/components/SocialLinks";
import { NewsletterForm } from "@/components/NewsletterForm";
import { CATEGORIES } from "@/lib/categories";

const sectionLinks = [
  { label: "Football", href: "/football" },
  { label: "Predictions", href: "/predictions" },
  { label: "Authors", href: "/authors" },
  { label: "Search", href: "/search" },
  { label: "RSS Feed", href: "/feed.xml" },
];

const companyLinks = [
  { label: "About Us", href: "/about" },
  { label: "Contact Us", href: "/contact" },
  { label: "Editorial Policy", href: "/editorial-policy" },
  { label: "Affiliate Disclosure", href: "/affiliate-disclosure" },
  { label: "Responsible Gambling", href: "/predictions/responsible-gambling" },
];

const legalLinks = [
  { label: "Privacy Policy", href: "/privacy-policy" },
  { label: "Cookie Policy", href: "/cookie-policy" },
  { label: "Terms & Conditions", href: "/terms-and-conditions" },
  { label: "Disclaimer", href: "/disclaimer" },
];

const categoryLinks = CATEGORIES.map(({ label, slug }) => ({ label, href: `/category/${slug}` }));

function LinkList({ title, links, columns = 1 }: { title: string; links: { label: string; href: string }[]; columns?: 1 | 2 }) {
  return (
    <div>
      <p className="kicker text-zinc-500">{title}</p>
      <ul className={`mt-3 grid gap-x-6 gap-y-0 ${columns === 2 ? "grid-cols-2" : ""}`}>
        {links.map(({ label, href }) => (
          <li key={href}>
            <Link href={href} className="inline-flex min-h-10 items-center text-sm text-zinc-300 transition-colors hover:text-white">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="mt-16 border-t border-rule-strong bg-footer">
      {/* Newsletter */}
      <div className="border-b border-rule">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="max-w-md">
            <h2 className="text-xl text-white sm:text-2xl">The Fena Daily newsletter</h2>
            <p className="mt-1 text-sm leading-relaxed text-zinc-400">
              The day&apos;s most useful stories across AI, football, crypto, business and politics. Free, once a day.
            </p>
          </div>
          <div className="w-full lg:max-w-md [&_form]:mt-0">
            <NewsletterForm />
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-10 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.4fr_1.6fr_1fr_1fr]">
          <div>
            <Link href="/" className="font-serif text-2xl font-semibold tracking-[-0.02em] text-white">
              Fena Daily<span className="text-[#f59e0b]" aria-hidden>.</span>
            </Link>
            <p className="mt-2 max-w-xs text-sm leading-relaxed text-zinc-400">
              Independent reporting and explainers on AI, football, crypto, business, technology and the ideas shaping our world.
            </p>
            <SocialLinks className="mt-4" />
          </div>
          <LinkList title="Topics" links={categoryLinks} columns={2} />
          <LinkList title="Sections" links={sectionLinks} />
          <LinkList title="Company" links={companyLinks} />
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-rule pt-5 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Fena Daily. All rights reserved.</p>
          <ul className="grid grid-cols-2 gap-x-4 sm:flex sm:flex-wrap sm:gap-y-2">
            {legalLinks.map(({ label, href }) => (
              <li key={href}>
                <Link href={href} className="inline-flex min-h-10 items-center transition-colors hover:text-zinc-300">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
