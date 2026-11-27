import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";
import { getPredictionBySlug } from "@/predictions/data";
import {
  codeStatus,
  effectiveStatus,
  isCodeCopyable,
  formatDay,
  isPlausibleSlug,
  isSettled,
  matchDate,
  matchupLabel,
  selectionCountLabel,
  totalOdds,
  typeLabel,
} from "@/predictions/logic";
import type { Prediction } from "@/predictions/types";

// Node runtime: shares the WordPress data layer (sanitize-html etc.) with
// the pages. Lives under /api/og/ so robots.txt's existing `Allow: /api/og`
// already lets social and search crawlers fetch it.
export const runtime = "nodejs";

const W = 1200;
const H = 630;

const STATUS_STYLE = {
  won: { label: "WON", color: "#6ee7b7", bg: "rgba(52,211,153,0.14)", border: "rgba(52,211,153,0.45)" },
  lost: { label: "LOST", color: "#fca5a5", bg: "rgba(239,68,68,0.14)", border: "rgba(239,68,68,0.45)" },
  void: { label: "VOID", color: "#d4d4d8", bg: "rgba(161,161,170,0.14)", border: "rgba(161,161,170,0.4)" },
} as const;

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

function Card({ p }: { p: Prediction | null }) {
  const title = p ? clip(p.title, 88) : "Football predictions, match analysis & daily picks";
  const titleSize = title.length <= 40 ? 62 : title.length <= 64 ? 52 : 44;
  const status = p ? effectiveStatus(p) : "pending";
  const settled = p && isSettled(status) ? STATUS_STYLE[status as keyof typeof STATUS_STYLE] : null;
  const odds = p ? totalOdds(p) : null;
  // A two-line title leaves room for two selection rows, not three.
  const rows = p ? p.selections.slice(0, title.length > 64 ? 2 : 3) : [];
  const more = p ? p.selections.length - rows.length : 0;
  const codeUsable = Boolean(p?.booking?.code) && p !== null && isCodeCopyable(codeStatus(p));

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        padding: "52px 64px",
        background: "linear-gradient(135deg, #08111f 0%, #111827 55%, #020617 100%)",
        fontFamily: "system-ui, -apple-system, sans-serif",
        color: "#ffffff",
      }}
    >
      {/* Brand row */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: 22, fontWeight: 800, color: "#fbbf24", letterSpacing: "0.08em" }}>FENA DAILY</span>
          <span style={{ fontSize: 22, fontWeight: 400, color: "#e4e4e7", letterSpacing: "0.08em" }}>PREDICTIONS</span>
        </div>
        {p && (
          <span style={{ fontSize: 20, color: "#d4d4d8", padding: "6px 16px", borderRadius: 999, border: "1px solid rgba(255,255,255,0.15)" }}>
            {formatDay(matchDate(p), { weekday: true })}
          </span>
        )}
      </div>

      {/* Type + status */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 34 }}>
        <span
          style={{
            fontSize: 18,
            fontWeight: 700,
            color: "#fcd34d",
            background: "rgba(251,191,36,0.13)",
            border: "1px solid rgba(251,191,36,0.3)",
            padding: "5px 14px",
            borderRadius: 999,
            letterSpacing: "0.08em",
          }}
        >
          {p ? typeLabel(p).toUpperCase() : "TODAY'S PICKS"}
        </span>
        {p && p.selections.length > 1 && (
          <span style={{ fontSize: 18, color: "#a1a1aa" }}>{selectionCountLabel(p.selections.length)}</span>
        )}
        {settled && (
          <span
            style={{
              fontSize: 18,
              fontWeight: 800,
              color: settled.color,
              background: settled.bg,
              border: `1px solid ${settled.border}`,
              padding: "5px 14px",
              borderRadius: 999,
              letterSpacing: "0.1em",
            }}
          >
            {settled.label}
          </span>
        )}
      </div>

      {/* Title */}
      <div style={{ display: "flex", marginTop: 18, fontSize: titleSize, fontWeight: 800, lineHeight: 1.1, letterSpacing: "-0.02em", maxWidth: 1060 }}>
        {title}
      </div>

      {/* Selections / excerpt */}
      <div style={{ display: "flex", flexDirection: "column", marginTop: "auto", gap: 10 }}>
        {rows.map((s, i) => (
          <div
            key={i}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "12px 20px",
              borderRadius: 14,
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            <span style={{ fontSize: 24, color: "#e4e4e7", maxWidth: 640 }}>{clip(matchupLabel(s) || s.market, 44)}</span>
            <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
              <span style={{ fontSize: 24, fontWeight: 700, color: "#ffffff" }}>{clip(s.pick, 26)}</span>
              {s.odds !== null && <span style={{ fontSize: 24, fontWeight: 700, color: "#fde68a" }}>{s.odds.toFixed(2)}</span>}
            </div>
          </div>
        ))}
        {more > 0 && <span style={{ fontSize: 20, color: "#a1a1aa", paddingLeft: 6 }}>{`+ ${more} more ${more === 1 ? "selection" : "selections"}`}</span>}
        {p && rows.length === 0 && p.excerpt && (
          <span style={{ fontSize: 26, color: "#a1a1aa", lineHeight: 1.4, maxWidth: 1000 }}>{clip(p.excerpt, 140)}</span>
        )}
      </div>

      {/* Footer */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 26 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 8, height: 8, borderRadius: 4, background: "#fbbf24" }} />
          <span style={{ fontSize: 20, color: "#a1a1aa" }}>fenadaily.com/predictions</span>
          <span style={{ fontSize: 16, color: "#71717a", marginLeft: 14 }}>18+ · Bet responsibly</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {odds && p && p.selections.length > 1 && (
            <span style={{ fontSize: 20, fontWeight: 700, color: "#fde68a", padding: "6px 16px", borderRadius: 999, border: "1px solid rgba(253,230,138,0.35)" }}>
              {`Total odds ${odds.value.toFixed(2)}`}
            </span>
          )}
          {codeUsable && p?.booking && (
            <span style={{ fontSize: 20, fontWeight: 700, color: "#0f172a", background: "#fbbf24", padding: "6px 16px", borderRadius: 999 }}>
              {p.booking.bookmaker ? `${clip(p.booking.bookmaker, 16)} code inside` : "Booking code inside"}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // A CMS error falls back to the generic branded card (briefly cached
  // below) rather than failing the image for every platform crawler.
  const p = isPlausibleSlug(slug) ? await getPredictionBySlug(slug).catch(() => null) : null;
  const versioned = request.nextUrl.searchParams.has("v");

  return new ImageResponse(<Card p={p} />, {
    width: W,
    height: H,
    headers: {
      // A versioned URL (?v=<modified>) for a found prediction never changes
      // content, so CDNs and crawlers may keep it for a long time. The
      // generic fallback (unknown slug / CMS hiccup) is cached briefly so it
      // can't get stuck in front of a real prediction.
      "Cache-Control":
        p && versioned
          ? "public, max-age=86400, s-maxage=31536000, stale-while-revalidate=86400"
          : "public, max-age=300, s-maxage=300",
    },
  });
}
