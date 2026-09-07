import Link from "next/link";
import { Icon } from "@/components/Icon";
import type { StandingRow, FormResult } from "@/lib/tournaments";

// Real football-style league table (spec §10), styled like a professional
// Premier-League standings: position colour zones, a Form guide, zebra rows
// and a bold points column. All figures come from real match results.
export function StandingsTable({
  rows,
  form,
  qualifyCount,
}: {
  rows: StandingRow[];
  form?: Record<string, FormResult[]>;
  qualifyCount?: number;
}) {
  if (rows.length === 0) {
    return (
      <div className="card flex flex-col items-center justify-center py-12 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/15 text-brand-light">
          <Icon name="chart" size={24} />
        </span>
        <h3 className="mt-3 font-semibold text-white">Standings not available yet</h3>
        <p className="mt-1 max-w-sm text-sm text-slate-400">
          The table updates automatically as match results are recorded.
        </p>
      </div>
    );
  }

  const total = rows.length;
  // Default qualification zone = top half advance to the knockout stage.
  const qual = qualifyCount ?? Math.max(1, Math.floor(total / 2));

  // Left colour bar per position zone (champion / qualification / elimination).
  const zone = (pos: number): { bar: string; tint: string } => {
    if (pos === 1) return { bar: "bg-[#F59E0B]", tint: "bg-[#F59E0B]/[0.06]" }; // leader — gold
    if (pos <= qual) return { bar: "bg-success", tint: "bg-success/[0.05]" }; // qualification — green
    if (pos === total && total > 2) return { bar: "bg-danger", tint: "bg-danger/[0.05]" }; // bottom — red
    return { bar: "bg-transparent", tint: "" };
  };

  const FormDot = ({ r }: { r: FormResult }) => {
    const cls =
      r === "W" ? "bg-success text-white" : r === "L" ? "bg-danger text-white" : "bg-slate-500 text-white";
    return (
      <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${cls}`}>{r}</span>
    );
  };

  const Th = ({ children, hint }: { children: React.ReactNode; hint?: string }) => (
    <th title={hint} className="px-2 py-3 text-center font-semibold">
      {children}
    </th>
  );

  return (
    <div className="card overflow-hidden p-0">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-white/10 bg-white/[0.04] text-[11px] uppercase tracking-wide text-slate-400">
              <th className="w-12 px-2 py-3 text-center font-semibold">#</th>
              <th className="px-3 py-3 text-left font-semibold">Player</th>
              <Th hint="Played">Pl</Th>
              <Th hint="Won">W</Th>
              <Th hint="Drawn">D</Th>
              <Th hint="Lost">L</Th>
              <Th hint="Goals for">GF</Th>
              <Th hint="Goals against">GA</Th>
              <Th hint="Goal difference">GD</Th>
              <th className="px-3 py-3 text-center font-bold text-white">Pts</th>
              <th className="hidden px-3 py-3 text-left font-semibold sm:table-cell">Form</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const pos = i + 1;
              const z = zone(pos);
              const f = form?.[r.player_id] ?? [];
              return (
                <tr
                  key={r.player_id}
                  className={`border-b border-white/5 transition hover:bg-white/[0.04] ${z.tint}`}
                >
                  <td className="relative px-2 py-3 text-center">
                    <span className={`absolute left-0 top-0 h-full w-1 ${z.bar}`} />
                    <span className="text-sm font-bold text-white">{pos}</span>
                  </td>
                  <td className="px-3 py-3">
                    <Link href={`/players/${r.player_id}`} className="font-semibold text-white hover:text-brand-light">
                      {r.display_name ?? "G2X Player"}
                    </Link>
                  </td>
                  <td className="px-2 py-3 text-center tabular-nums text-slate-300">{r.played}</td>
                  <td className="px-2 py-3 text-center tabular-nums text-slate-300">{r.wins}</td>
                  <td className="px-2 py-3 text-center tabular-nums text-slate-300">{r.draws}</td>
                  <td className="px-2 py-3 text-center tabular-nums text-slate-300">{r.losses}</td>
                  <td className="px-2 py-3 text-center tabular-nums text-slate-300">{r.goals_for}</td>
                  <td className="px-2 py-3 text-center tabular-nums text-slate-300">{r.goals_against}</td>
                  <td className="px-2 py-3 text-center font-semibold tabular-nums text-white">
                    {r.goal_difference > 0 ? `+${r.goal_difference}` : r.goal_difference}
                  </td>
                  <td className="px-3 py-3 text-center text-base font-extrabold tabular-nums text-white">{r.points}</td>
                  <td className="hidden px-3 py-3 sm:table-cell">
                    <div className="flex items-center gap-1">
                      {f.length === 0 ? (
                        <span className="text-xs text-slate-600">—</span>
                      ) : (
                        f.map((res, idx) => <FormDot key={idx} r={res} />)
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Legend — qualification / elimination zones */}
      <div className="flex flex-wrap items-center gap-4 border-t border-white/10 px-4 py-3 text-[11px] text-slate-400">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#F59E0B]" /> Leader
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-success" /> Qualification
        </span>
        {total > 2 && (
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-danger" /> Elimination
          </span>
        )}
      </div>
    </div>
  );
}
