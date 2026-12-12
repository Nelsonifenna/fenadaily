"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { XIcon, FacebookIcon, WhatsAppIcon, TelegramIcon, CopyLinkIcon, CheckIcon } from "@/components/ShareSection";
import { buildShareLinks, type ShareTarget } from "@/predictions/logic";
import { copyText } from "./clipboard";
import { track } from "./track";

type Props = {
  /** Canonical public URL of the prediction — never a preview/CMS URL. */
  url: string;
  title: string;
  /** Short message prepended to the link on WhatsApp / X / Telegram. */
  text: string;
  slug: string;
  /** Prediction-specific social image, offered as a download in the panel. */
  imagePath?: string;
  variant?: "panel" | "compact";
  /** Compact menu direction: "up" inside cards (overflow-hidden), "down-left" in page button rows. */
  menuPlacement?: "up" | "down-left";
};

const ShareIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="18" cy="5" r="3" />
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="19" r="3" />
    <path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98" />
  </svg>
);

const DownloadIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
  </svg>
);

const TARGETS: { id: ShareTarget; name: string; icon: React.ReactNode }[] = [
  { id: "whatsapp", name: "WhatsApp", icon: <WhatsAppIcon /> },
  { id: "x", name: "X", icon: <XIcon /> },
  { id: "telegram", name: "Telegram", icon: <TelegramIcon /> },
  { id: "facebook", name: "Facebook", icon: <FacebookIcon /> },
];

const noopSubscribe = () => () => {};

/** Web Share API support, read after hydration so server and client HTML match. */
function useCanNativeShare(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => typeof navigator !== "undefined" && typeof navigator.share === "function",
    () => false
  );
}

const PILL =
  "inline-flex min-h-10 items-center gap-2 rounded-full border border-rule-strong bg-ink-raised px-4 py-2 text-sm font-medium text-zinc-200 transition-colors hover:border-gold-rule hover:bg-amber-400 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const MENU_ITEM =
  "flex min-h-11 w-full items-center gap-3 rounded-[2px] px-3 py-2 text-left text-sm text-zinc-200 transition-colors hover:bg-zinc-900 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300";

export function PredictionShare({ url, title, text, slug, imagePath, variant = "panel", menuPlacement = "up" }: Props) {
  const links = buildShareLinks(url, text);
  const canNativeShare = useCanNativeShare();
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    function onPointer(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function handleCopy() {
    track("prediction_copy_link", { slug });
    const ok = await copyText(url);
    setCopyState(ok ? "copied" : "failed");
    window.setTimeout(() => setCopyState("idle"), 2500);
  }

  /** Returns true when the native sheet handled it (or the user cancelled it). */
  async function handleNativeShare(): Promise<boolean> {
    track("prediction_share_native", { slug });
    try {
      await navigator.share({ title, text, url });
      return true;
    } catch (err) {
      // AbortError = the user closed the sheet; anything else = unsupported
      // in this context, so fall back to the manual options.
      return err instanceof DOMException && err.name === "AbortError";
    }
  }

  function onTarget(id: ShareTarget) {
    track("prediction_share", { slug, target: id });
    setOpen(false);
  }

  const copyLabel = copyState === "copied" ? "Link copied!" : copyState === "failed" ? "Copy failed" : "Copy link";
  const status = (
    <span className="sr-only" role="status" aria-live="polite">
      {copyState === "copied" ? "Link copied to clipboard" : copyState === "failed" ? `Couldn't copy automatically. The link is ${url}` : ""}
    </span>
  );

  if (variant === "compact") {
    return (
      <div ref={rootRef} className="relative">
        <button
          type="button"
          aria-haspopup="true"
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          aria-label={`Share: ${title}`}
          onClick={async () => {
            track("prediction_share_open", { slug });
            if (!open && canNativeShare && (await handleNativeShare())) return;
            setOpen((o) => !o);
          }}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-rule-strong bg-ink-raised px-3.5 py-1.5 text-xs font-semibold text-zinc-200 transition-colors hover:border-gold-rule hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
        >
          <ShareIcon />
          Share
        </button>
        {open && (
          <div
            id={menuId}
            className={`absolute z-30 w-56 max-w-[calc(100vw-2rem)] ${menuPlacement === "up" ? "bottom-full right-0 mb-2" : "right-0 mt-2"} rounded-[2px] border border-rule bg-ink-raised p-1.5 shadow-fd`}
          >
            {TARGETS.map((t) => (
              <a
                key={t.id}
                href={links[t.id]}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onTarget(t.id)}
                className={MENU_ITEM}
                aria-label={`Share on ${t.name} (opens in a new tab)`}
              >
                {t.icon}
                {t.name}
              </a>
            ))}
            <button type="button" onClick={handleCopy} className={MENU_ITEM}>
              {copyState === "copied" ? <CheckIcon /> : <CopyLinkIcon />}
              {copyLabel}
            </button>
            {status}
          </div>
        )}
      </div>
    );
  }

  return (
    <section aria-labelledby={`${menuId}-h`} className="card-fd pt-6">
      <h2 id={`${menuId}-h`} className="kicker">
        Share this prediction
      </h2>
      <div className="mt-4 flex flex-wrap gap-2 sm:gap-3">
        {TARGETS.map((t) => (
          <a
            key={t.id}
            href={links[t.id]}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onTarget(t.id)}
            aria-label={`Share on ${t.name} (opens in a new tab)`}
            className={PILL}
          >
            {t.icon}
            <span>{t.name}</span>
          </a>
        ))}
        <button type="button" onClick={handleCopy} className={PILL}>
          {copyState === "copied" ? <CheckIcon /> : <CopyLinkIcon />}
          <span>{copyLabel}</span>
        </button>
        {canNativeShare && (
          <button type="button" onClick={() => void handleNativeShare()} className={PILL}>
            <ShareIcon />
            <span>Share…</span>
          </button>
        )}
        {imagePath && (
          <a
            href={imagePath}
            download={`fenadaily-${slug}.png`}
            onClick={() => track("prediction_download_image", { slug })}
            className={PILL}
          >
            <DownloadIcon />
            <span>Download image</span>
          </a>
        )}
      </div>
      {copyState === "failed" && (
        <p className="mt-3 break-all text-xs text-zinc-400">
          Couldn&apos;t copy automatically — select and copy this link: <span className="select-all text-zinc-200">{url}</span>
        </p>
      )}
      {status}
    </section>
  );
}
