import type { Metadata } from "next";
import Link from "next/link";
import { FootballBreadcrumb } from "@/components/football/FootballBreadcrumb";
import { breadcrumbSchema, hubMetadata } from "@/predictions/page-meta";

const DESC =
  "Betting involves financial risk. Fena Daily's responsible gambling guidance: warning signs, practical limits, and free, confidential support services.";

export const metadata: Metadata = hubMetadata({
  path: "/predictions/responsible-gambling",
  title: "Responsible Gambling",
  description: DESC,
  indexable: true,
});

const RESOURCES = [
  {
    name: "Gambling Therapy",
    href: "https://www.gamblingtherapy.org/",
    body: "Free, confidential online support for anyone affected by gambling, available internationally (including Nigeria) with live chat and support groups.",
  },
  {
    name: "Gamblers Anonymous",
    href: "https://www.gamblersanonymous.org/",
    body: "A worldwide fellowship of people who share their experience to help each other recover from a gambling problem. Online and in-person meetings.",
  },
  {
    name: "GamCare",
    href: "https://www.gamcare.org.uk/",
    body: "Information, advice and a self-assessment tool to check whether your gambling is becoming a problem.",
  },
  {
    name: "BeGambleAware",
    href: "https://www.begambleaware.org/",
    body: "Practical guidance on safer gambling, blocking tools, and support for family and friends.",
  },
];

export default function ResponsibleGamblingPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbSchema([
              { name: "Home", path: "" },
              { name: "Predictions", path: "/predictions" },
              { name: "Responsible Gambling", path: "/predictions/responsible-gambling" },
            ])
          ),
        }}
      />
      <FootballBreadcrumb items={[{ label: "Home", href: "/" }, { label: "Predictions", href: "/predictions" }, { label: "Responsible Gambling" }]} />

      <article className="rounded-2xl border border-white/10 bg-zinc-950/85 p-5 sm:rounded-[28px] sm:p-8 md:p-10">
        <p className="text-xs font-semibold uppercase tracking-[0.4em] text-amber-400">18+ only</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">Responsible gambling</h1>
        <p className="mt-4 max-w-3xl text-base leading-relaxed text-zinc-300">
          Fena Daily Predictions publishes football analysis and opinions. We are not a bookmaker, we don&apos;t take bets,
          and no prediction — ours or anyone else&apos;s — is ever guaranteed. Betting involves real financial risk.
        </p>

        <div className="mt-8 space-y-8 text-sm leading-relaxed text-zinc-300 sm:text-base">
          <section>
            <h2 className="text-lg font-bold text-white sm:text-xl">Our standards</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5">
              <li>Every prediction is our opinion based on analysis. We never describe picks as &quot;sure&quot;, &quot;guaranteed&quot; or &quot;risk-free&quot;.</li>
              <li>We publish every result, including losses, and calculate our <Link href="/predictions/results" className="text-amber-300 hover:text-amber-200">track record</Link> from the full history.</li>
              <li>Booking codes are only marked &quot;Active&quot; when we&apos;ve checked them. Bookmaker links may be affiliate links; see our <Link href="/affiliate-disclosure" className="text-amber-300 hover:text-amber-200">affiliate disclosure</Link>.</li>
              <li>Our content is intended for adults aged 18 and over in places where betting is legal.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white sm:text-xl">Keep it under control</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5">
              <li>Treat betting as paid entertainment, never as a way to make money or pay bills.</li>
              <li>Decide a budget before you start, and only stake money you can afford to lose.</li>
              <li>Never chase losses by betting more to win money back.</li>
              <li>Accumulators can pay big, but every extra selection makes winning less likely.</li>
              <li>Use the deposit limits, time-outs and self-exclusion tools that licensed bookmakers provide.</li>
              <li>Don&apos;t bet when you&apos;re stressed, upset, or have been drinking.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white sm:text-xl">Warning signs</h2>
            <p className="mt-3">It may be time to stop and talk to someone if you:</p>
            <ul className="mt-3 list-disc space-y-1.5 pl-5">
              <li>spend more money or time on betting than you meant to;</li>
              <li>borrow money, sell things or skip bills to keep betting;</li>
              <li>feel anxious, irritable or low when you aren&apos;t betting;</li>
              <li>hide your betting from family or friends.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white sm:text-xl">Free, confidential help</h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {RESOURCES.map((r) => (
                <li key={r.name} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                  <a href={r.href} target="_blank" rel="noopener noreferrer" className="font-semibold text-amber-300 hover:text-amber-200">
                    {r.name} ↗
                  </a>
                  <p className="mt-1.5 text-sm text-zinc-400">{r.body}</p>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white sm:text-xl">The law</h2>
            <p className="mt-3">
              Gambling laws differ by country and, in Nigeria, by state. It is your responsibility to check that betting is
              legal for you where you live and that you only use licensed operators. If you are under 18, you must not bet.
            </p>
          </section>
        </div>
      </article>
    </>
  );
}
