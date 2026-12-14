import type { Metadata } from "next";
import { jsonLd } from "@/lib/json-ld";
import { ContactForm } from "./ContactForm";
import { SocialLinks } from "@/components/SocialLinks";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.fenadaily.com";
const DESC = "Get in touch with Fena Daily for inquiries, feedback, corrections, collaborations, or advertising.";

export const metadata: Metadata = {
  title: "Contact Us",
  description: DESC,
  alternates: { canonical: `${SITE_URL}/contact`, types: { "application/rss+xml": [{ url: "/feed.xml", title: "Fena Daily" }] } },
  openGraph: {
    type: "website",
    url: `${SITE_URL}/contact`,
    title: "Contact Us | Fena Daily",
    description: DESC,
    images: [{ url: `/api/og?title=Contact+Fena+Daily`, width: 1200, height: 630, alt: "Contact Fena Daily" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Contact Us | Fena Daily",
    description: DESC,
    images: [`/api/og?title=Contact+Fena+Daily`],
  },
};

const schema = {
  "@context": "https://schema.org",
  "@type": "ContactPage",
  name: "Contact Fena Daily",
  description: DESC,
  url: `${SITE_URL}/contact`,
  publisher: { "@id": `${SITE_URL}/#organization` },
};

const contactTypes = [
  {
    heading: "General Inquiries",
    body: "Questions about our coverage, the publication, or anything else about Fena Daily.",
  },
  {
    heading: "Corrections & Feedback",
    body: "If you believe something we've published is inaccurate or misleading, please let us know. We take corrections seriously and respond promptly.",
  },
  {
    heading: "Partnerships & Collaborations",
    body: "We're open to thoughtful collaborations with brands and organizations that align with our editorial values. Reach out with a brief proposal.",
  },
  {
    heading: "Advertising",
    body: "Interested in reaching our audience? Get in touch with a brief overview of what you have in mind, and we'll follow up with details on current opportunities.",
  },
];

export default function ContactPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(schema) }}
      />
      <main className="text-white">
        <div className="mx-auto max-w-3xl px-4 pb-2 pt-8 sm:pb-4 sm:pt-12 lg:px-8 lg:pt-16">
          <div className="card-fd pt-6">
            <p className="kicker">Contact</p>
            <h1 className="mt-4 text-[2rem] leading-[1.08] text-white sm:text-[2.75rem]">
              Get in Touch
            </h1>

            <p className="mt-6 text-sm leading-relaxed text-zinc-300 sm:text-base">
              We&apos;d love to hear from you. Whether you have a question, a correction,
              a story tip, or want to explore a partnership, use the form below or email
              us directly.
            </p>

            {/* Contact type cards */}
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {contactTypes.map(({ heading, body }) => (
                <div
                  key={heading}
                  className="border-t border-rule py-4"
                >
                  <p className="text-sm font-semibold text-white">{heading}</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{body}</p>
                </div>
              ))}
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <div className="border-t border-rule py-3.5">
                <p className="kicker">Business Email</p>
                <p className="mt-1.5 text-sm text-zinc-300">
                  <a
                    href="mailto:fenadaily@gmail.com"
                    className="font-medium text-amber-300 transition-colors hover:text-amber-200"
                  >
                    fenadaily@gmail.com
                  </a>
                </p>
                <p className="mt-1 text-xs text-zinc-500">General inquiries, partnerships, and advertising.</p>
              </div>
              <div className="border-t border-rule py-3.5">
                <p className="kicker text-zinc-500">Corrections</p>
                <p className="mt-1.5 text-sm text-zinc-300">
                  <a
                    href="mailto:fenadaily@gmail.com?subject=Correction%20request"
                    className="font-medium text-amber-300 transition-colors hover:text-amber-200"
                  >
                    fenadaily@gmail.com
                  </a>
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  Flag an inaccuracy, we review every correction request.
                </p>
              </div>
            </div>

            <p className="mt-4 text-xs text-zinc-500">
              We aim to respond to all messages within <span className="text-zinc-300">48 hours</span>.
            </p>

            {/* Social links */}
            <div className="mt-8 border-t border-rule pt-6">
              <p className="mb-3 text-xs font-medium uppercase tracking-[0.08em] text-zinc-500">
                Also Find Us On
              </p>
              <SocialLinks />
            </div>

            <ContactForm email={null} />
          </div>
        </div>
      </main>
    </>
  );
}
