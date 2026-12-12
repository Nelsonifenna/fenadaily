"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import type { MatchSummary } from "@/football/types";
import { MatchStatusBadge } from "./MatchStatusBadge";

function TeamCrest({ name, crestUrl }: { name: string; crestUrl?: string }) {
  const [failed, setFailed] = useState(false);
  if (!crestUrl || failed) {
    const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
    return (
      <span aria-hidden className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-[9px] font-bold text-zinc-200 ring-1 ring-rule">
        {initials || "?"}
      </span>
    );
  }
  return (
    <Image
      src={crestUrl}
      alt=""
      width={24}
      height={24}
      className="h-6 w-6 shrink-0 rounded-full bg-zinc-900 object-contain ring-1 ring-rule"
      unoptimized
      onError={() => setFailed(true)}
    />
  );
}

function TeamRow({ name, crestUrl, score }: { name: string; crestUrl?: string; score: number | null }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <TeamCrest name={name} crestUrl={crestUrl} />
        <span className="truncate text-sm font-semibold text-white">{name}</span>
      </div>
      {score !== null && <span className="shrink-0 text-base font-bold tabular-nums text-white">{score}</span>}
    </div>
  );
}

export function MatchCard({ match }: { match: MatchSummary }) {
  const kickoff = new Date(match.kickoff);
  const timeLabel = kickoff.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

  return (
    <Link
      href={`/football/watch/${match.slug}`}
      className="card-fd block p-4 transition-shadow duration-200 hover:shadow-[0_2px_4px_rgba(60,48,20,0.06),0_18px_36px_-18px_rgba(60,48,20,0.35)]"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="kicker truncate">{match.competition.name}</span>
        <MatchStatusBadge status={match.status} minute={match.minute} />
      </div>
      <div className="space-y-2">
        <TeamRow name={match.homeTeam.name} crestUrl={match.homeTeam.crestUrl} score={match.score.home} />
        <TeamRow name={match.awayTeam.name} crestUrl={match.awayTeam.crestUrl} score={match.score.away} />
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-rule pt-2.5 text-xs text-zinc-500">
        <span>{match.status === "scheduled" ? `Kicks off ${timeLabel}` : match.venue?.name ?? ""}</span>
        <span className="font-medium text-amber-200">Details →</span>
      </div>
    </Link>
  );
}
