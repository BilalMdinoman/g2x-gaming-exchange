import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { getCurrentRole } from "@/lib/roles";
import { getPlayerProfile } from "@/lib/players";
import { createClient } from "@/lib/supabase/server";
import { gameLabel } from "@/components/TournamentCard";
import { Icon } from "@/components/Icon";
import { AdminPlayerControls, type RegMod } from "@/components/AdminPlayerControls";

export const dynamic = "force-dynamic";
export const metadata = { title: "Player · G2X Admin" };

/* eslint-disable @typescript-eslint/no-explicit-any */

function fmtDate(iso: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
}

export default async function AdminPlayerPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const { ok, error } = await searchParams;
  const role = await getCurrentRole();

  const profile = await getPlayerProfile(id);
  if (!profile) notFound();

  const supabase = await createClient();
  const [{ data: sus }, { data: regRows }] = await Promise.all([
    supabase.from("profiles").select("is_suspended, suspension_reason").eq("id", id).maybeSingle(),
    supabase
      .from("tournament_registrations")
      .select("id, status, tournament:tournaments(id, name)")
      .eq("player_id", id)
      .order("created_at", { ascending: false }),
  ]);

  const suspended = !!(sus as any)?.is_suspended;
  const regs: RegMod[] = ((regRows as any[]) ?? []).map((r) => ({
    id: r.id,
    tournamentName: r.tournament?.name ?? "Tournament",
    status: r.status,
  }));

  const p = profile.profile;
  const s = profile.stats;
  const winRate = s.played ? Math.round((s.wins / s.played) * 100) : 0;
  const name = p.display_name || p.username || "Player";

  const stat = (label: string, value: string | number) => (
    <div className="px-4 py-3 text-center">
      <p className="font-display text-xl font-bold text-white">{value}</p>
      <p className="mt-0.5 text-[11px] uppercase tracking-wide text-slate-500">{label}</p>
    </div>
  );

  return (
    <div className="min-h-[70vh] bg-surface">
      {/* header band */}
      <div className="border-b border-white/10 bg-navy">
        <div className="container-content py-6">
          <Link href="/admin/players" className="text-xs font-semibold text-brand-light hover:text-white">
            ← Players
          </Link>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand/20 text-xl font-bold text-white">
              {p.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.avatar_url} alt="" className="h-full w-full object-cover" />
              ) : (
                name.charAt(0).toUpperCase()
              )}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-bold text-white">{name}</h1>
                {suspended && (
                  <span className="rounded-md bg-danger/15 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-danger">
                    Suspended
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-sm text-slate-400">
                @{p.username || "player"}
                {p.country ? ` · ${p.country}` : ""}
                {p.state ? `, ${p.state}` : ""}
                {" · Joined "}
                {fmtDate(p.created_at)}
              </p>
            </div>
            <div className="ml-auto">
              <Link href={`/players/${id}`} className="btn-secondary text-xs">View public profile</Link>
            </div>
          </div>
        </div>
      </div>

      <div className="container-content space-y-6 py-8">
        {ok && (
          <div className="rounded-xl border border-success/30 bg-success/10 p-3 text-sm text-success">Done.</div>
        )}
        {error && (
          <div className="rounded-xl border border-danger/30 bg-danger/10 p-3 text-sm text-[#f87171]">{error}</div>
        )}

        {/* stat strip */}
        <div className="grid grid-cols-3 divide-x divide-y divide-white/5 overflow-hidden rounded-xl border border-white/10 sm:grid-cols-6 sm:divide-y-0">
          {stat("Tournaments", s.tournaments)}
          {stat("Played", s.played)}
          {stat("Won", s.wins)}
          {stat("Drawn", s.draws)}
          {stat("Lost", s.losses)}
          {stat("Win %", `${winRate}%`)}
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
          {/* left — tournament history */}
          <div className="card p-5">
            <h2 className="mb-4 font-display text-sm font-semibold uppercase tracking-[0.12em] text-white">
              Tournament history
            </h2>
            {profile.history.length === 0 ? (
              <p className="text-sm text-slate-500">No tournaments yet.</p>
            ) : (
              <div className="divide-y divide-white/5">
                {profile.history.map((h) => (
                  <div key={h.tournament_id} className="flex items-center gap-3 py-3">
                    <Icon name="trophy" size={15} className={h.isChampion ? "text-[#F5B301]" : "text-slate-500"} />
                    <div className="min-w-0 flex-1">
                      <Link href={`/admin/tournaments/${h.tournament_id}`} className="truncate text-sm font-semibold text-white hover:text-brand-light">
                        {h.name}
                      </Link>
                      <p className="truncate text-xs text-slate-500">
                        {h.game_slug ? gameLabel(h.game_slug) : "—"} · {h.status}
                        {h.position ? ` · #${h.position}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md bg-white/5 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-300">
                      {h.reg_status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* right — moderation */}
          <AdminPlayerControls
            playerId={id}
            playerName={name}
            suspended={suspended}
            suspensionReason={(sus as any)?.suspension_reason ?? null}
            isSuper={role.isSuperAdmin}
            regs={regs}
          />
        </div>
      </div>
    </div>
  );
}
