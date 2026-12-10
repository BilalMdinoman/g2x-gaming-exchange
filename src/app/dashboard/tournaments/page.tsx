import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyTournaments, getMyUpcomingMatches } from "@/lib/tournaments";
import { gameLabel } from "@/components/TournamentCard";
import { Icon } from "@/components/Icon";

export const dynamic = "force-dynamic";
export const metadata = { title: "My Tournaments" };

function regBadge(status: string): string {
  return status === "confirmed" ? "badge-success" : status === "rejected" ? "badge-danger" : "badge-pending";
}

export default async function MyTournamentsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?redirect=/dashboard/tournaments");

  const [regs, matches] = await Promise.all([getMyTournaments(), getMyUpcomingMatches()]);

  return (
    <div className="min-h-[70vh] bg-surface">
      <div className="border-b border-slate-100 bg-white">
        <div className="container-content py-8">
          <Link href="/dashboard" className="mb-2 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy">
            <Icon name="arrow-right" size={14} className="rotate-180" /> Dashboard
          </Link>
          <h1 className="text-2xl font-bold text-navy">My tournaments</h1>
          <p className="mt-1 text-sm text-slate-500">Your registrations, fixtures and results.</p>
        </div>
      </div>

      <div className="container-content grid gap-8 py-8 lg:grid-cols-3">
        {/* Registrations */}
        <div className="lg:col-span-2">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-400">Registrations</h2>
          {regs.length === 0 ? (
            <div className="card flex flex-col items-center justify-center py-14 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/15 text-brand-light">
                <Icon name="trophy" size={24} />
              </span>
              <h3 className="mt-3 font-semibold text-white">You haven&apos;t joined a tournament yet</h3>
              <p className="mt-1 max-w-sm text-sm text-slate-400">Browse open competitions and register to compete.</p>
              <Link href="/arena" className="btn-primary mt-5">Explore tournaments</Link>
            </div>
          ) : (
            <div className="space-y-2">
              {regs.map((r, i) =>
                r.tournament ? (
                  <Link
                    key={i}
                    href={
                      r.reg_status === "confirmed"
                        ? `/arena/${r.tournament.slug ?? r.tournament.id}/hub`
                        : `/arena/${r.tournament.slug ?? r.tournament.id}`
                    }
                    className="flex items-center gap-3 rounded-xl border border-white/10 bg-navy/40 px-4 py-3 transition hover:border-brand/40"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand/15 text-brand-light">
                      <Icon name="swords" size={16} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-white">{r.tournament.name}</p>
                      <p className="text-xs text-slate-500">{gameLabel(r.tournament.game_slug)}</p>
                    </div>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <span className={regBadge(r.reg_status)}>
                        {r.reg_status === "pending" ? "Pending" : r.reg_status}
                      </span>
                      {r.reg_status === "confirmed" && (
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-brand-light">
                          Tournament →
                        </span>
                      )}
                    </span>
                  </Link>
                ) : null,
              )}
            </div>
          )}
        </div>

        {/* Upcoming fixtures */}
        <div>
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-400">My upcoming matches</h2>
          {matches.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-navy/40 p-5 text-sm text-slate-400">
              No scheduled matches right now.
            </div>
          ) : (
            <div className="space-y-2">
              {matches.map((m) => {
                const mine = "You";
                const oppHome = m.home_id === user.id;
                const opponent = (oppHome ? m.away?.display_name : m.home?.display_name) ?? "TBD";
                return (
                  <Link
                    key={m.id}
                    href={`/arena/${m.tournament?.slug ?? m.tournament_id}?tab=fixtures`}
                    className="block rounded-xl border border-white/10 bg-navy/40 px-4 py-3 transition hover:border-brand/40"
                  >
                    <p className="text-xs text-slate-500">
                      {m.tournament?.name} · MD{m.round}
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-white">
                      {mine} <span className="text-slate-500">vs</span> {opponent}
                    </p>
                    {m.scheduled_at && (
                      <p className="mt-0.5 text-xs text-brand-light">
                        {new Date(m.scheduled_at).toLocaleString("en-NG", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    )}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
