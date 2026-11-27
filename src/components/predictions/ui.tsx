// Small server-rendered building blocks shared across the Predictions pages.
import Link from "next/link";
import type { CodeStatus, Outcome, Prediction } from "@/predictions/types";
import { CODE_STATUS_LABELS, OUTCOME_LABELS } from "@/predictions/logic";

const OUTCOME_CLASSES: Record<Outcome, string> = {
  pending: "bg-white/5 text-zinc-300 ring-white/15",
  won: "bg-emerald-400/15 text-emerald-300 ring-emerald-400/30",
  lost: "bg-red-500/15 text-red-300 ring-red-400/30",
  void: "bg-zinc-500/15 text-zinc-300 ring-zinc-400/25",
  postponed: "bg-amber-400/15 text-amber-300 ring-amber-400/30",
};

export function OutcomeBadge({ status, size = "sm" }: { status: Outcome; size?: "sm" | "md" }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold uppercase tracking-wide ring-1 ${OUTCOME_CLASSES[status]} ${
        size === "md" ? "px-3 py-1 text-xs" : "px-2.5 py-0.5 text-[11px]"
      }`}
    >
      {status === "won" && <span aria-hidden>✓</span>}
      {status === "lost" && <span aria-hidden>✕</span>}
      {OUTCOME_LABELS[status]}
    </span>
  );
}

const CODE_CLASSES: Record<CodeStatus, string> = {
  active: "bg-emerald-400/15 text-emerald-300 ring-emerald-400/30",
  unverified: "bg-white/5 text-zinc-300 ring-white/15",
  expired: "bg-zinc-500/15 text-zinc-400 ring-zinc-400/25",
  unavailable: "bg-zinc-500/15 text-zinc-400 ring-zinc-400/25",
  "not-provided": "bg-zinc-500/15 text-zinc-400 ring-zinc-400/25",
};

export function CodeStatusBadge({ status }: { status: CodeStatus }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ring-1 ${CODE_CLASSES[status]}`}>
      {CODE_STATUS_LABELS[status]}
    </span>
  );
}

export function TypePill({ label }: { label: string }) {
  return (
    <span className="rounded-full bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.15em] text-amber-300 ring-1 ring-amber-400/25">
      {label}
    </span>
  );
}

/** Two-letter monogram in place of team crests (no reliable crest source for editor-typed teams). */
export function TeamMark({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/[0.07] text-[10px] font-bold text-zinc-300 ring-1 ring-white/10">
      {initials || "?"}
    </span>
  );
}

export function PredictionsEmpty({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-zinc-950/70 px-5 py-12 text-center sm:rounded-[28px] sm:px-8 sm:py-16">
      <p className="text-3xl" aria-hidden>⚽</p>
      <h2 className="mt-4 text-lg font-semibold text-white sm:text-xl">{title}</h2>
      <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-zinc-400">{body}</p>
    </div>
  );
}

export function SectionTitle({ eyebrow, title, href, hrefLabel = "View all" }: { eyebrow?: string; title: string; href?: string; hrefLabel?: string }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3 sm:mb-5">
      <div>
        {eyebrow && <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-amber-400">{eyebrow}</p>}
        <h2 className="mt-1 text-lg font-bold text-white sm:text-xl">{title}</h2>
      </div>
      {href && (
        <Link href={href} className="shrink-0 text-xs font-medium text-zinc-400 transition-colors hover:text-amber-300">
          {hrefLabel} →
        </Link>
      )}
    </div>
  );
}

/** Compact responsible-gambling notice used on every Predictions page. */
export function ResponsibleGamblingNotice({ compact = false }: { compact?: boolean }) {
  return (
    <aside
      aria-label="Responsible gambling"
      className={`rounded-2xl border border-white/10 bg-zinc-950/70 ${compact ? "p-4" : "p-5 sm:p-6"}`}
    >
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-red-400/40 text-xs font-bold text-red-300" aria-label="18 plus">
          18+
        </span>
        <div className="text-xs leading-relaxed text-zinc-400 sm:text-sm">
          <p>
            <strong className="font-semibold text-zinc-200">Predictions are opinion and analysis, not guarantees.</strong>{" "}
            Betting involves real financial risk and you can lose the money you stake. Only bet what you can afford to lose,
            never chase losses, and check that betting is legal where you live. For adults 18+ only.
          </p>
          <p className="mt-2">
            <Link href="/predictions/responsible-gambling" className="font-medium text-amber-300 transition-colors hover:text-amber-200">
              Responsible gambling &amp; where to get help →
            </Link>
          </p>
        </div>
      </div>
    </aside>
  );
}

export function predictionHref(p: Pick<Prediction, "slug">): string {
  return `/predictions/${p.slug}`;
}
