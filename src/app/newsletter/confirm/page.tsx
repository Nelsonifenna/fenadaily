"use client";

import { useActionState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { confirmNewsletter, type ConfirmState } from "../actions";

const initial: ConfirmState = { status: "idle" };

// The confirmation is a POST button, not a bare GET link, so email security
// scanners that prefetch links cannot subscribe anyone by accident.
function ConfirmForm() {
  const params = useSearchParams();
  const email = params.get("email") ?? "";
  const token = params.get("token") ?? "";

  const [state, action, pending] = useActionState(confirmNewsletter, initial);

  if (!email || !token) {
    return (
      <div className="text-center">
        <p className="text-zinc-400">
          This confirmation link is missing required information. Please subscribe
          again to get a fresh link.
        </p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-full bg-amber-400 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-[#f59e0b]"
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
          You&apos;re subscribed!
        </p>
        <p className="mt-2 text-sm text-green-300">
          <span className="break-all">{email}</span> is now on the Fena Daily
          newsletter. A welcome email is on its way.
        </p>
        <Link
          href="/"
          className="mt-5 inline-block rounded-full bg-amber-400 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-[#f59e0b]"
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
        Press the button below to subscribe{" "}
        <span className="break-all font-medium text-white">{email}</span>{" "}
        to the Fena Daily newsletter.
      </p>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <button
          type="submit"
          disabled={pending}
          aria-disabled={pending}
          className="rounded-full bg-amber-400 px-6 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-[#f59e0b] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
        >
          {pending ? "Confirming…" : "Confirm subscription"}
        </button>
        <Link
          href="/"
          className="rounded-[3px] border border-rule px-6 py-3 text-center text-sm font-medium text-zinc-300 transition-colors hover:border-rule-strong hover:bg-zinc-900/60 hover:text-white"
        >
          Not now
        </Link>
      </div>
    </form>
  );
}

export default function ConfirmSubscriptionPage() {
  return (
    <main className="text-white">
      <div className="mx-auto max-w-lg px-4 py-16 sm:py-24 lg:px-8">
        <div className="card-fd pt-6">
          <p className="kicker">Newsletter</p>
          <h1 className="mt-3 text-2xl font-bold text-white sm:text-3xl">
            Confirm your subscription
          </h1>
          <div className="mt-6">
            <Suspense fallback={<p className="text-sm text-zinc-400">Loading…</p>}>
              <ConfirmForm />
            </Suspense>
          </div>
        </div>
      </div>
    </main>
  );
}
