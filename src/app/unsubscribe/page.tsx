"use client";

import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";
import { processUnsubscribe, type UnsubscribeState } from "./actions";

const initial: UnsubscribeState = { status: "idle" };

function UnsubscribeForm() {
  const params = useSearchParams();
  const email  = params.get("email") ?? "";
  const token  = params.get("token") ?? "";

  const [state, action, pending] = useActionState(processUnsubscribe, initial);

  if (!email || !token) {
    return (
      <div className="text-center">
        <p className="text-zinc-400">This unsubscribe link is missing required information.</p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-full bg-amber-400 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-[#f59e0b] transition-colors"
        >
          Back to Fena Daily
        </Link>
      </div>
    );
  }

  if (state.status === "success") {
    return (
      <div
        role="alert"
        aria-live="polite"
        className="rounded-[3px] border border-green-400/20 bg-green-400/10 px-6 py-5 text-center"
      >
        <p className="flex items-center justify-center gap-2 font-semibold text-green-300">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          You&apos;ve been unsubscribed.
        </p>
        <p className="mt-2 text-sm text-green-300">
          {email} has been removed from the Fena Daily newsletter.
        </p>
        <Link
          href="/"
          className="mt-5 inline-block rounded-[3px] border border-rule px-5 py-2.5 text-sm font-medium text-zinc-300 hover:border-rule-strong hover:bg-zinc-900/60 hover:text-white transition-colors"
        >
          Back to Fena Daily
        </Link>
      </div>
    );
  }

  return (
    <form action={action} noValidate>
      <input type="hidden" name="email" value={email} />
      <input type="hidden" name="token" value={token} />

      {state.status === "error" && (
        <p
          role="alert"
          aria-live="polite"
          className="mb-4 rounded-[2px] border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-300"
        >
          {state.message}
        </p>
      )}

      <p className="text-sm text-zinc-400">
        You are about to unsubscribe{" "}
        <span className="break-all font-medium text-white">{email}</span>{" "}
        from the Fena Daily newsletter.
      </p>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <button
          type="submit"
          disabled={pending}
          aria-disabled={pending}
          className="rounded-full bg-[#b91c1c] px-6 py-3 text-sm font-semibold text-[#ffffff] transition-colors hover:bg-[#991b1b] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
        >
          {pending ? "Unsubscribing…" : "Confirm unsubscribe"}
        </button>
        <Link
          href="/"
          className="rounded-[3px] border border-rule px-6 py-3 text-center text-sm font-medium text-zinc-300 hover:border-rule-strong hover:bg-zinc-900/60 hover:text-white transition-colors"
        >
          Keep my subscription
        </Link>
      </div>
    </form>
  );
}

export default function UnsubscribePage() {
  return (
    <main className="text-white">
      <div className="mx-auto max-w-lg px-4 py-16 sm:py-24 lg:px-8">
        <div className="card-fd pt-6">
          <p className="kicker">Newsletter</p>
          <h1 className="mt-3 text-2xl font-bold text-white sm:text-3xl">
            Unsubscribe
          </h1>
          <div className="mt-6">
            <Suspense fallback={<p className="text-zinc-400 text-sm">Loading…</p>}>
              <UnsubscribeForm />
            </Suspense>
          </div>
        </div>
      </div>
    </main>
  );
}
