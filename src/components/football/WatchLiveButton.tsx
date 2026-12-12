export function WatchLiveButton({ href, className = "" }: { href: string; className?: string }) {
  const isExternal = href.startsWith("http");
  return (
    <a
      href={href}
      target={isExternal ? "_blank" : undefined}
      rel={isExternal ? "noopener noreferrer" : undefined}
      className={`inline-flex items-center gap-2 rounded-full bg-amber-400 px-6 py-3 shadow-[0_1px_3px_rgba(60,48,20,0.25)] text-sm font-bold text-slate-950 transition-colors hover:bg-[#f59e0b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-background ${className}`}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M8 5v14l11-7z" />
      </svg>
      Watch Live
    </a>
  );
}
