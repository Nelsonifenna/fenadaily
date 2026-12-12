import type { Metadata } from "next";
import Link from "next/link";
import { FootballBreadcrumb } from "@/components/football/FootballBreadcrumb";
import { PredictionCard } from "@/components/predictions/PredictionCard";
import { PredictionsEmpty } from "@/components/predictions/ui";
import { getAllPredictionsStrict as getAllPredictions } from "@/predictions/data";
import {
  OUTCOME_LABELS,
  effectiveStatus,
  formatMonthKey,
  isAccumulator,
  isSingle,
  matchDate,
  monthKey,
} from "@/predictions/logic";
import { breadcrumbSchema, hubMetadata } from "@/predictions/page-meta";
import type { Outcome, Prediction } from "@/predictions/types";

const PER_PAGE = 24;

const TYPE_FILTERS = {
  all: { label: "All types", test: () => true },
  accumulators: { label: "Accumulators", test: (p: Prediction) => isAccumulator(p) },
  singles: { label: "Singles", test: (p: Prediction) => isSingle(p) },
  analysis: { label: "Match analysis", test: (p: Prediction) => p.type === "analysis" && p.selections.length === 0 },
} as const;
type TypeFilter = keyof typeof TYPE_FILTERS;

const STATUS_VALUES: Outcome[] = ["pending", "won", "lost", "void", "postponed"];

type SP = Promise<Record<string, string | string[] | undefined>>;

function readParams(sp: Record<string, string | string[] | undefined>) {
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const type: TypeFilter = one("type") in TYPE_FILTERS ? (one("type") as TypeFilter) : "all";
  const status = (STATUS_VALUES as string[]).includes(one("status")) ? (one("status") as Outcome) : null;
  const month = /^\d{4}-\d{2}$/.test(one("month")) ? one("month") : null;
  const page = Math.max(1, Math.min(1000, Number(one("page")) || 1));
  return { type, status, month, page, hasParams: Object.keys(sp).length > 0 };
}

function href(f: { type: TypeFilter; status: Outcome | null; month: string | null }, page = 1) {
  const q = new URLSearchParams();
  if (f.type !== "all") q.set("type", f.type);
  if (f.status) q.set("status", f.status);
  if (f.month) q.set("month", f.month);
  if (page > 1) q.set("page", String(page));
  const s = q.toString();
  return `/predictions/archive${s ? `?${s}` : ""}`;
}

const DESC = "Browse every past Fena Daily football prediction by month, type and result.";

// Filtered / paginated variants are noindex (canonical → the bare archive),
// so filters can't spawn thousands of thin, near-duplicate indexable URLs.
export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const { hasParams } = readParams(await searchParams);
  const all = await getAllPredictions();
  return hubMetadata({
    path: "/predictions/archive",
    title: "Football Predictions Archive",
    ogTitle: "Predictions Archive",
    description: DESC,
    indexable: all.length > 0 && !hasParams,
  });
}

export default async function ArchivePage({ searchParams }: { searchParams: SP }) {
  const f = readParams(await searchParams);
  const all = await getAllPredictions();
  const months = [...new Set(all.map((p) => monthKey(matchDate(p))))].sort().reverse();

  const filtered = all.filter(
    (p) =>
      TYPE_FILTERS[f.type].test(p) &&
      (!f.status || effectiveStatus(p) === f.status) &&
      (!f.month || monthKey(matchDate(p)) === f.month)
  );
  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const current = Math.min(f.page, pages);
  const items = filtered.slice((current - 1) * PER_PAGE, current * PER_PAGE);
  const active = f.type !== "all" || f.status || f.month;

  const selectClass =
    "min-h-11 w-full rounded-[3px] border border-zinc-500 bg-ink-raised px-3 text-base sm:text-sm text-zinc-100 shadow-[0_1px_2px_rgba(60,48,20,0.06)] focus:border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-300/40";

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbSchema([{ name: "Home", path: "" }, { name: "Predictions", path: "/predictions" }, { name: "Archive", path: "/predictions/archive" }])),
        }}
      />
      <FootballBreadcrumb items={[{ label: "Home", href: "/" }, { label: "Predictions", href: "/predictions" }, { label: "Archive" }]} />

      <header className="border-b border-rule-strong pb-5 pt-1">
        <p className="kicker">Archive</p>
        <h1 className="mt-3 text-[2rem] leading-[1.08] text-white sm:text-[2.75rem]">Predictions archive</h1>
        <p className="dek mt-3 max-w-2xl text-[1.0625rem] sm:text-lg">{DESC}</p>
      </header>

      {all.length === 0 ? (
        <div className="mt-8">
          <PredictionsEmpty title="The archive is empty for now" body="Past predictions will be listed here once they're published." />
        </div>
      ) : (
        <>
          {/* Plain GET form: works without JavaScript and keeps filter state in the URL. */}
          <form method="get" action="/predictions/archive" className="mt-8 grid gap-3 card-fd py-5 md:grid-cols-[1fr_1fr_1fr_auto] md:items-end sm:p-5">
            <label className="text-xs font-semibold text-zinc-300">
              Type
              <select name="type" defaultValue={f.type} className={`mt-1.5 ${selectClass}`}>
                {Object.entries(TYPE_FILTERS).map(([id, t]) => (
                  <option key={id} value={id}>{t.label}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-zinc-300">
              Result
              <select name="status" defaultValue={f.status ?? ""} className={`mt-1.5 ${selectClass}`}>
                <option value="">Any result</option>
                {STATUS_VALUES.map((s) => (
                  <option key={s} value={s}>{OUTCOME_LABELS[s]}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-zinc-300">
              Month
              <select name="month" defaultValue={f.month ?? ""} className={`mt-1.5 ${selectClass}`}>
                <option value="">Any month</option>
                {months.map((m) => (
                  <option key={m} value={m}>{formatMonthKey(m)}</option>
                ))}
              </select>
            </label>
            <div className="flex gap-2">
              <button type="submit" className="min-h-11 rounded-full bg-amber-400 px-5 text-sm font-semibold text-slate-950 transition-colors hover:bg-[#f59e0b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-background">
                Filter
              </button>
              {active && (
                <Link href="/predictions/archive" className="inline-flex min-h-11 items-center rounded-[3px] border border-rule-strong bg-ink-raised px-4 text-sm text-zinc-300 transition-colors hover:border-amber-400 hover:text-white">
                  Reset
                </Link>
              )}
            </div>
          </form>

          <p className="mt-5 text-sm text-zinc-500" role="status">
            {filtered.length} {filtered.length === 1 ? "prediction" : "predictions"}
            {f.month ? ` in ${formatMonthKey(f.month)}` : ""}
          </p>

          {items.length === 0 ? (
            <p className="mt-4 card-fd py-6 text-sm text-zinc-400">No predictions match these filters.</p>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((p) => (
                <PredictionCard key={p.slug} prediction={p} headingLevel={2} />
              ))}
            </div>
          )}

          {pages > 1 && (
            <nav aria-label="Archive pages" className="mt-6 flex items-center justify-between gap-3 text-sm">
              {current > 1 ? (
                <Link href={href(f, current - 1)} className="inline-flex min-h-10 items-center rounded-[3px] border border-rule-strong bg-ink-raised px-4 text-zinc-200 transition-colors hover:border-amber-400 hover:text-amber-200">← Newer</Link>
              ) : <span />}
              <span className="text-zinc-500">Page {current} of {pages}</span>
              {current < pages ? (
                <Link href={href(f, current + 1)} className="inline-flex min-h-10 items-center rounded-[3px] border border-rule-strong bg-ink-raised px-4 text-zinc-200 transition-colors hover:border-amber-400 hover:text-amber-200">Older →</Link>
              ) : <span />}
            </nav>
          )}
        </>
      )}
    </>
  );
}
