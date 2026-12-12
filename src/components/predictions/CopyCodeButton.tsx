"use client";

import { useState } from "react";
import { copyText } from "./clipboard";
import { track } from "./track";

export function CopyCodeButton({ code, bookmaker, slug }: { code: string; bookmaker: string; slug: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  async function onCopy() {
    track("prediction_booking_code_copy", { slug, bookmaker: bookmaker || "unknown" });
    const ok = await copyText(code);
    setState(ok ? "copied" : "failed");
    window.setTimeout(() => setState("idle"), 3000);
  }

  return (
    <div className="w-full sm:w-auto">
      <button
        type="button"
        onClick={onCopy}
        aria-label={`Copy booking code ${code}${bookmaker ? ` for ${bookmaker}` : ""}`}
        className={`inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-bold uppercase tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:w-auto ${
          state === "copied" ? "bg-emerald-300 text-zinc-950" : "bg-amber-400 text-slate-950 shadow-[0_1px_3px_rgba(60,48,20,0.25)] hover:bg-[#f59e0b]"
        }`}
      >
        {state === "copied" ? (
          <>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            Code copied!
          </>
        ) : (
          <>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="9" y="9" width="13" height="13" rx="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </svg>
            Copy booking code
          </>
        )}
      </button>
      <p role="status" aria-live="polite" className="mt-2 min-h-4 text-center text-xs text-zinc-400 sm:text-left">
        {state === "copied" && "Code copied! Paste it into the bookmaker's booking-code box."}
        {state === "failed" && "Couldn't copy automatically. Press and hold the code above to copy it."}
      </p>
    </div>
  );
}
