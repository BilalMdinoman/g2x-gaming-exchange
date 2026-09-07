import { Icon } from "@/components/Icon";
import type { MatchRow } from "@/lib/tournaments";

// Professional football-style fixtures grouped by matchday (spec §11).
function PlayerChip({
  name,
  avatar,
  align = "left",
}: {
  name: string;
  avatar: string | null | undefined;
  align?: "left" | "right";
}) {
  return (
    <div className={`flex min-w-0 flex-1 items-center gap-2 ${align === "right" ? "flex-row-reverse text-right" : ""}`}>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-b from-brand to-[#1741B6] text-xs font-bold text-white ring-1 ring-white/10">
        {avatar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatar} alt="" className="h-full w-full object-cover" />
        ) : (
          name.charAt(0)
        )}
      </span>
      <span className="truncate text-sm font-semibold text-white">{name}</span>
    </div>
  );
}

export function FixtureList({
  matches,
  emptyLabel = "Fixtures are generated once registration closes and the draw is made.",
}: {
  matches: MatchRow[];
  emptyLabel?: string;
}) {
  if (matches.length === 0) {
    return (
      <div className="card flex flex-col items-center justify-center py-12 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/15 text-brand-light">
          <Icon name="calendar" size={24} />
        </span>
        <h3 className="mt-3 font-semibold text-white">Nothing here yet</h3>
        <p className="mt-1 max-w-sm text-sm text-slate-400">{emptyLabel}</p>
      </div>
    );
  }

  // Group by round / matchday.
  const rounds = new Map<number, MatchRow[]>();
  for (const m of matches) {
    const arr = rounds.get(m.round) ?? [];
    arr.push(m);
    rounds.set(m.round, arr);
  }

  return (
    <div className="space-y-6">
      {[...rounds.entries()].map(([round, list]) => (
        <div key={round}>
          <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-brand-light">
            Matchday {round}
          </h3>
          <div className="space-y-2.5">
            {list.map((m) => {
              const done = m.status === "completed";
              const reported = m.status === "reported";
              const showScore = done || reported;
              const homeName = m.home?.display_name ?? "TBD";
              const awayName = m.away?.display_name ?? "TBD";
              return (
                <div key={m.id} className="card flex items-center gap-3 p-4">
                  <PlayerChip name={homeName} avatar={m.home?.avatar_url} />
                  <div className="flex shrink-0 flex-col items-center">
                    {showScore ? (
                      <span className="rounded-lg border border-white/10 bg-navy/70 px-3 py-1 text-base font-extrabold tabular-nums text-white">
                        {m.home_score ?? 0} - {m.away_score ?? 0}
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-slate-500">vs</span>
                    )}
                    {m.status === "live" ? (
                      <span className="mt-1 flex items-center gap-1 text-[10px] font-bold uppercase text-danger">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-danger" /> Live
                      </span>
                    ) : reported ? (
                      <span className="mt-1 text-[10px] font-semibold uppercase text-pending">Awaiting confirmation</span>
                    ) : done ? (
                      <span className="mt-1 text-[10px] font-semibold uppercase text-slate-500">Full time</span>
                    ) : m.scheduled_at ? (
                      <span className="mt-1 text-[10px] font-semibold text-slate-400">
                        {new Date(m.scheduled_at).toLocaleString("en-NG", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    ) : (
                      <span className="mt-1 text-[10px] font-semibold uppercase text-slate-500">Upcoming</span>
                    )}
                    {showScore && m.evidence_url && (
                      <a
                        href={m.evidence_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-brand-light hover:text-white"
                      >
                        <Icon name="image" size={11} /> Evidence
                      </a>
                    )}
                  </div>
                  <PlayerChip name={awayName} avatar={m.away?.avatar_url} align="right" />
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
