import Link from "next/link";
import type { Prediction } from "@/predictions/types";
import { codeStatus, isCodeCopyable, formatDay } from "@/predictions/logic";
import { CopyCodeButton } from "./CopyCodeButton";
import { CodeStatusBadge } from "./ui";

const STATUS_NOTE = {
  active: "The editor checked this code works on the bookmaker's site. Odds and availability can still change before kickoff.",
  unverified: "This code hasn't been re-checked since it was published. If the bookmaker rejects it, the selections are listed above so you can add them manually.",
  expired: "This code can no longer be used: its matches have started, it passed its expiry date, or the prediction is settled.",
  unavailable: "This code is no longer available from the bookmaker. The selections are listed above.",
} as const;

export function BookingCodePanel({ prediction, now }: { prediction: Prediction; now: Date }) {
  const status = codeStatus(prediction, now);
  const b = prediction.booking;

  if (!b || status === "not-provided") {
    return (
      <section id="booking-code" aria-labelledby="booking-code-h" className="scroll-mt-28 rounded-2xl border border-white/10 bg-zinc-950/70 p-5 sm:p-6">
        <h2 id="booking-code-h" className="text-xs font-semibold uppercase tracking-[0.35em] text-amber-300">Booking code</h2>
        <p className="mt-3 text-sm text-zinc-400">No booking code was provided for this prediction. The selections are listed above.</p>
      </section>
    );
  }

  const copyable = isCodeCopyable(status);

  return (
    <section
      id="booking-code"
      aria-labelledby="booking-code-h"
      className="scroll-mt-28 rounded-2xl border border-amber-400/25 bg-[linear-gradient(135deg,rgba(251,191,36,0.07),rgba(9,9,11,0.85)_55%)] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="booking-code-h" className="text-xs font-semibold uppercase tracking-[0.35em] text-amber-300">
          {b.bookmaker ? `${b.bookmaker} booking code` : "Booking code"}
        </h2>
        <CodeStatusBadge status={status} />
      </div>

      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <p
          className={`select-all break-all font-mono text-3xl font-bold tracking-[0.12em] sm:text-4xl ${copyable ? "text-white" : "text-zinc-500 line-through decoration-zinc-600"}`}
          aria-label={`Booking code: ${b.code.split("").join(" ")}`}
        >
          {b.code}
        </p>
        {copyable && <CopyCodeButton code={b.code} bookmaker={b.bookmaker} slug={prediction.slug} />}
      </div>

      <dl className="mt-4 grid gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2">
        {b.bookmaker && (
          <div className="flex gap-2">
            <dt className="text-zinc-500">Bookmaker</dt>
            <dd className="text-zinc-200">
              {b.bookmakerUrl ? (
                <a href={b.bookmakerUrl} target="_blank" rel="sponsored nofollow noopener noreferrer" className="text-amber-300 underline-offset-2 hover:underline">
                  {b.bookmaker} ↗
                </a>
              ) : (
                b.bookmaker
              )}
            </dd>
          </div>
        )}
        <div className="flex gap-2">
          <dt className="text-zinc-500">Published</dt>
          <dd className="text-zinc-200">
            <time dateTime={prediction.datePublished}>{formatDay(prediction.datePublished)}</time>
          </dd>
        </div>
        {b.expires && (
          <div className="flex gap-2">
            <dt className="text-zinc-500">Expires</dt>
            <dd className="text-zinc-200">{formatDay(`${b.expires}T12:00:00Z`)}</dd>
          </div>
        )}
        <div className="flex gap-2">
          <dt className="text-zinc-500">Covers</dt>
          <dd className="text-zinc-200">
            {prediction.selections.length} {prediction.selections.length === 1 ? "selection" : "selections"} listed on this page
          </dd>
        </div>
      </dl>

      <p className="mt-4 text-xs leading-relaxed text-zinc-400">
        {STATUS_NOTE[status]}{" "}
        {b.bookmaker
          ? `This code only works on ${b.bookmaker} — it can't be used with other bookmakers.`
          : "Booking codes only work on the bookmaker they were created on."}{" "}
        Fena Daily is not a bookmaker and does not accept bets.{" "}
        {b.bookmakerUrl && (
          <>
            Bookmaker links may be affiliate links — see our{" "}
            <Link href="/affiliate-disclosure" className="text-amber-300 hover:text-amber-200">affiliate disclosure</Link>.
          </>
        )}
      </p>
    </section>
  );
}
