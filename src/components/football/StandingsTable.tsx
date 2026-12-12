import type { StandingRow } from "@/football/types";

export function StandingsTable({
  rows,
  highlightTeamIds = [],
}: {
  rows: StandingRow[];
  highlightTeamIds?: string[];
}) {
  if (rows.length === 0) return null;

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-0 border-collapse text-sm tabular-nums">
        <thead>
          <tr className="border-b-2 border-gold-rule text-left text-[11px] uppercase tracking-wider text-zinc-500">
            <th className="py-2 pr-1.5 sm:pr-2 font-semibold">#</th>
            <th className="py-2 pr-1.5 sm:pr-2 font-semibold">Team</th>
            <th className="py-2 pr-1.5 sm:pr-2 text-center font-semibold">P</th>
            <th className="py-2 pr-1.5 sm:pr-2 text-center font-semibold">W</th>
            <th className="py-2 pr-1.5 sm:pr-2 text-center font-semibold">D</th>
            <th className="py-2 pr-1.5 sm:pr-2 text-center font-semibold">L</th>
            <th className="py-2 pr-1.5 sm:pr-2 text-center font-semibold">GD</th>
            <th className="py-2 pl-1.5 sm:pl-2 text-center font-semibold">Pts</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const highlighted = highlightTeamIds.includes(row.team.id);
            return (
              <tr
                key={row.team.id}
                className={`border-b border-rule transition-colors hover:bg-zinc-900 ${highlighted ? "bg-amber-400/15 font-medium text-white hover:bg-amber-400/20" : "text-zinc-300"}`}
              >
                <td className="py-2 pr-1.5 sm:pr-2 font-medium text-zinc-500">{row.position}</td>
                <td className={`max-w-[7.5rem] truncate py-2 pr-1.5 sm:max-w-none sm:pr-2 ${highlighted ? "font-semibold text-amber-200" : ""}`}>{row.team.name}</td>
                <td className="py-2 pr-1.5 sm:pr-2 text-center">{row.played}</td>
                <td className="py-2 pr-1.5 sm:pr-2 text-center">{row.won}</td>
                <td className="py-2 pr-1.5 sm:pr-2 text-center">{row.draw}</td>
                <td className="py-2 pr-1.5 sm:pr-2 text-center">{row.lost}</td>
                <td className="py-2 pr-1.5 sm:pr-2 text-center">{row.goalDifference >= 0 ? `+${row.goalDifference}` : row.goalDifference}</td>
                <td className="py-2 pl-1.5 sm:pl-2 text-center font-bold text-white">{row.points}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
