import type { Metadata } from "next";
import Link from "next/link";
import { FootballBreadcrumb } from "@/components/football/FootballBreadcrumb";
import { StatsSummary } from "@/components/predictions/StatsSummary";
import { OutcomeBadge, PredictionsEmpty, predictionHref } from "@/components/predictions/ui";
import { getAllPredictionsStrict as getAllPredictions } from "@/predictions/data";
import {
  computeStats,
  effectiveStatus,
  formatDay,
  formatMonthKey,
  isSettled,
  matchDate,
  matchupLabel,
  monthKey,
  totalOdds,
  typeLabel,
} from "@/predictions/logic";
import { breadcrumbSchema, hubMetadata } from "@/predictions/page-meta";
import type { Prediction } from "@/predictions/types";

const PER_PAGE = 50;
const FILTERS = [
  { id: "all", label: "All" },
  { id: "settled", label: "Settled" },
  { id: "pending", label: "Pending" },
] as const;
type FilterId = (typeof FILTERS)[number]["id"];

type SP = Promise<Record<string, string | string[] | undefined>>;

function readParams(sp: Record<string, string | string[] | undefined>) {
  const raw = typeof sp.show === "string" ? sp.show : "all";
  const show: FilterId = FILTERS.some((f) => f.id === raw) ? (raw as FilterId) : "all";
  const page = Math.max(1, Math.min(1000, Number(typeof sp.page === "string" ? sp.page : 1) || 1));
  return { show, page, hasParams: Object.keys(sp).length > 0 };
}

const DESC =
  "Every Fena Daily football prediction and its outcome — won, lost, void or pending — with selections, odds and a track record calculated from the full history.";

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const { hasParams } = readParams(await searchParams);
  const bets = (await getAllPredictions()).filter((p) => p.selections.length > 0);
  return hubMetadata({
    path: "/predictions/results",
    title: "Football Prediction Results & Track Record",
    ogTitle: "Prediction Results",
    description: DESC,
    indexable: bets.length > 0 && !hasParams,
  });
}

function href(show: FilterId, page = 1) {
  const q = new URLSearchParams();
  if (show !== "all") q.set("show", show);
  if (page > 1) q.set("page", String(page));
  const s = q.toString();
  return `/predictions/results${s ? `?${s}` : ""}`;
}

function monthlyBreakdown(bets: Prediction[]) {
  const map = new Map<string, { won: number; lost: number; void: number; open: number }>();
  for (const p of bets) {
    const key = monthKey(matchDate(p));
    const row = map.get(key) ?? { won: 0, lost: 0, void: 0, open: 0 };
    const s = effectiveStatus(p);
    if (s === "won" || s === "lost" || s === "void") row[s] += 1;
    else row.open += 1;
    map.set(key, row);
  }
  return [...map.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 12);
}

export default async function ResultsPage({ searchParams }: { searchParams: SP }) {
  const { show, page } = readParams(await searchParams);
  const all = await getAllPredictions();
  // Only predictions with selections are bets with an outcome; analysis-only
  // articles have nothing to settle.
  const bets = all.filter((p) => p.selections.length > 0);
  const stats = computeStats(all);

  const filtered = bets.filter((p) => {
    const s = effectiveStatus(p);
    if (show === "settled") return isSettled(s);
    if (show === "pending") return !isSettled(s);
    return true;
  });
  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const current = Math.min(page, pages);
  const rows = filtered.slice((current - 1) * PER_PAGE, current * PER_PAGE);
  const months = monthlyBreakdown(bets);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbSchema([{ name: "Home", path: "" }, { name: "Predictions", path: "/predictions" }, { name: "Results", path: "/predictions/results" }])),
        }}
      />
      <FootballBreadcrumb items={[{ label: "Home", href: "/" }, { label: "Predictions", href: "/predictions" }, { label: "Results" }]} />

      <header className="border-b border-rule-strong pb-5 pt-1">
        <p className="kicker">Results</p>
        <h1 className="mt-3 text-[2rem] leading-[1.08] text-white sm:text-[2.75rem]">Prediction results &amp; track record</h1>
        <p className="dek mt-3 max-w-2xl text-[1.0625rem] sm:text-lg">
          Every prediction we publish stays here after it&apos;s settled, including the ones that lost. Statistics are
          calculated automatically from this list.
        </p>
      </header>

      {bets.length === 0 ? (
        <div className="mt-8">
          <PredictionsEmpty title="No results yet" body="Results appear here as soon as predictions are published and settled." />
        </div>
      ) : (
        <>
          <div className="mt-8">
            <StatsSummary stats={stats} showLink={false} />
          </div>

          <section className="mt-10" aria-labelledby="history-h">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-t-[3px] border-gold-rule pt-2.5">
              <h2 id="history-h" className="text-xl font-bold text-white sm:text-[1.375rem]">Results history</h2>
              <nav aria-label="Filter results" className="flex gap-1.5">
                {FILTERS.map((f) => (
                  <Link
                    key={f.id}
                    href={href(f.id)}
                    aria-current={show === f.id ? "page" : undefined}
                    className={`inline-flex min-h-10 items-center rounded-full px-4 text-sm font-medium transition-colors ${
                      show === f.id ? "bg-amber-400 font-semibold text-slate-950" : "text-zinc-300 underline decoration-amber-400/50 underline-offset-4 transition-colors hover:text-white"
                    }`}
                  >
                    {f.label}
                  </Link>
                ))}
              </nav>
            </div>

            {rows.length === 0 ? (
              <p className="py-6 text-sm text-zinc-400">Nothing to show for this filter.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-0 md:min-w-[720px] text-left text-sm tabular-nums">
                  <caption className="sr-only">Prediction results, newest first</caption>
                  <thead className="border-b-2 border-gold-rule text-[11px] uppercase tracking-wider text-zinc-500">
                    <tr>
                      <th scope="col" className="px-2 py-3 sm:px-4 font-medium">Date</th>
                      <th scope="col" className="px-2 py-3 sm:px-4 font-medium">Prediction</th>
                      <th scope="col" className="hidden px-2 py-3 sm:px-4 font-medium md:table-cell">Selections &amp; results</th>
                      <th scope="col" className="px-2 py-3 sm:px-4 text-right font-medium">Odds</th>
                      <th scope="col" className="px-2 py-3 sm:px-4 font-medium">Outcome</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule">
                    {rows.map((p) => {
                      const odds = totalOdds(p);
                      return (
                        <tr key={p.slug} className="align-top transition-colors hover:bg-zinc-900">
                          <td className="whitespace-nowrap px-2 py-3 sm:px-4 text-zinc-400">
                            <time dateTime={matchDate(p)}>{formatDay(matchDate(p))}</time>
                          </td>
                          <td className="px-2 py-3 sm:px-4">
                            <Link href={predictionHref(p)} className="font-medium text-white decoration-amber-400 decoration-2 underline-offset-4 hover:underline">{p.title}</Link>
                            <p className="mt-0.5 text-xs text-zinc-500">{typeLabel(p)}</p>
                          </td>
                          <td className="hidden px-2 py-3 sm:px-4 md:table-cell">
                            <ul className="space-y-1 text-xs">
                              {p.selections.map((s, i) => (
                                <li key={i} className="flex flex-wrap items-center gap-x-2 text-zinc-300">
                                  <span>{matchupLabel(s)}</span>
                                  <span className="text-zinc-500">·</span>
                                  <span className="text-white">{s.pick}</span>
                                  {s.result && <span className="tabular-nums text-zinc-400">({s.result})</span>}
                                  {s.status !== "pending" && <OutcomeBadge status={s.status} />}
                                </li>
                              ))}
                            </ul>
                          </td>
                          <td className="whitespace-nowrap px-2 py-3 sm:px-4 text-right tabular-nums font-semibold text-amber-200">{odds ? odds.value.toFixed(2) : "—"}</td>
                          <td className="px-2 py-3 sm:px-4"><OutcomeBadge status={effectiveStatus(p)} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {pages > 1 && (
              <nav aria-label="Results pages" className="mt-5 flex items-center justify-between gap-3 text-sm">
                {current > 1 ? (
                  <Link href={href(show, current - 1)} className="inline-flex min-h-10 items-center rounded-[3px] border border-rule-strong bg-ink-raised px-4 text-zinc-200 transition-colors hover:border-gold-rule hover:text-amber-200">← Newer</Link>
                ) : <span />}
                <span className="text-zinc-500">Page {current} of {pages}</span>
                {current < pages ? (
                  <Link href={href(show, current + 1)} className="inline-flex min-h-10 items-center rounded-[3px] border border-rule-strong bg-ink-raised px-4 text-zinc-200 transition-colors hover:border-gold-rule hover:text-amber-200">Older →</Link>
                ) : <span />}
              </nav>
            )}
          </section>

          {months.length > 0 && (
            <section className="mt-10" aria-labelledby="monthly-h">
              <h2 id="monthly-h" className="section-rule text-xl font-bold text-white sm:text-[1.375rem]">By month</h2>
              <div className="overflow-x-auto">
                <table className="w-full min-w-0 text-sm tabular-nums">
                  <thead className="border-b-2 border-gold-rule text-[11px] uppercase tracking-wider text-zinc-500">
                    <tr>
                      <th scope="col" className="px-2 py-3 sm:px-4 text-left font-medium">Month</th>
                      <th scope="col" className="px-2 py-3 sm:px-4 text-right font-medium">Won</th>
                      <th scope="col" className="px-2 py-3 sm:px-4 text-right font-medium">Lost</th>
                      <th scope="col" className="px-2 py-3 sm:px-4 text-right font-medium">Void</th>
                      <th scope="col" className="px-2 py-3 sm:px-4 text-right font-medium">Pending</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule tabular-nums">
                    {months.map(([key, r]) => (
                      <tr key={key} className="transition-colors hover:bg-zinc-900">
                        <th scope="row" className="px-2 py-2.5 sm:px-4 text-left font-sans font-medium text-zinc-200">
                          <Link href={`/predictions/archive?month=${key}`} className="decoration-amber-400 decoration-2 underline-offset-4 hover:underline">{formatMonthKey(key)}</Link>
                        </th>
                        <td className="px-2 py-2.5 sm:px-4 text-right text-emerald-300">{r.won}</td>
                        <td className="px-2 py-2.5 sm:px-4 text-right text-red-300">{r.lost}</td>
                        <td className="px-2 py-2.5 sm:px-4 text-right text-zinc-300">{r.void}</td>
                        <td className="px-2 py-2.5 sm:px-4 text-right text-zinc-400">{r.open}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </>
  );
}
