"use client";

import { useActionState, useId } from "react";
import { subscribeNewsletter, type NewsletterState } from "@/app/newsletter/actions";

const initial: NewsletterState = { status: "idle" };

export function NewsletterForm({ stacked = false }: { stacked?: boolean }) {
  const [state, action, pending] = useActionState(subscribeNewsletter, initial);
  const uid = useId();

  if (state.status === "pending") {
    return (
      <div
        role="alert"
        aria-live="polite"
        className="mt-4 rounded-[3px] border border-green-400/20 bg-green-400/10 px-4 py-3"
      >
        <p className="flex items-center gap-2 font-semibold text-green-300">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          Almost there — check your inbox
        </p>
        <p className="mt-1 text-sm text-green-300">
          We sent a confirmation link to your email address. Click it to finish subscribing — it expires in 48 hours.
        </p>
      </div>
    );
  }

  return (
    <form action={action} noValidate className="relative mt-4">
      {/* Honeypot: hidden from people, auto-filled by form bots. */}
      <div aria-hidden="true" className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden">
        <label htmlFor={`${uid}-website`}>Website</label>
        <input id={`${uid}-website`} name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      {/* Render timestamp for the server-side minimum fill-time check. */}
      <input
        type="hidden"
        name="startedAt"
        defaultValue=""
        ref={(el) => {
          if (el && !el.value) el.value = String(Date.now());
        }}
      />
      {state.status === "error" && (
        <p
          role="alert"
          aria-live="polite"
          className="mb-3 rounded-[3px] border border-red-400/40 bg-red-500/10 px-4 py-2.5 text-sm text-red-300"
        >
          {state.message}
        </p>
      )}

      <div className={`flex flex-col gap-3 ${stacked ? "" : "sm:flex-row sm:items-center"}`}>
        <label htmlFor={`${uid}-email`} className="sr-only">
          Email address
        </label>
        <input
          id={`${uid}-email`}
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
          placeholder="Enter your email address"
          disabled={pending}
          className={`w-full rounded-[3px] border border-zinc-500 bg-ink-raised px-3.5 py-2.5 text-base sm:text-sm text-white placeholder:text-zinc-500 focus:border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-300/50 disabled:opacity-50${stacked ? "" : " sm:max-w-xs"}`}
        />
        <button
          type="submit"
          disabled={pending}
          aria-disabled={pending}
          className="shrink-0 rounded-full bg-amber-400 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-[#f59e0b] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
        >
          {pending ? "Subscribing…" : "Subscribe"}
        </button>
      </div>

      <p className="mt-3 text-xs text-zinc-500">
        No spam. Unsubscribe at any time.
      </p>
    </form>
  );
}
