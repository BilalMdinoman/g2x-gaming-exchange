import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { getCurrentRole } from "@/lib/roles";
import { getGamingPlayers } from "@/lib/adminGaming";
import { Icon } from "@/components/Icon";

export const dynamic = "force-dynamic";
export const metadata = { title: "Players · Admin" };

function fmtDate(iso: string) {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
}

export default async function AdminPlayersPage() {
  await requireAdmin();
  const role = await getCurrentRole();
  const players = await getGamingPlayers();
  const totalConfirmed = players.reduce((s, p) => s + p.confirmed, 0);

  return (
    <div className="min-h-[70vh] bg-surface">
      <div className="border-b border-slate-100 bg-white">
        <div className="container-content py-8">
          <Link href="/admin" className="mb-2 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy">
            <Icon name="arrow-right" size={14} className="rotate-180" /> Admin
          </Link>
          <h1 className="text-2xl font-bold text-navy">Players</h1>
          <p className="mt-1 text-sm text-slate-500">
            {role.isSuperAdmin ? "Everyone competing across G2X." : "Players in your assigned tournaments."}
            {players.length > 0 && (
              <> · <span className="font-semibold text-navy">{players.length}</span> player{players.length > 1 ? "s" : ""} · <span className="font-semibold text-navy">{totalConfirmed}</span> confirmed entries</>
            )}
          </p>
        </div>
      </div>

      <div className="container-content py-8">
        {players.length === 0 ? (
          <div className="card flex flex-col items-center justify-center py-16 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand/15 text-brand-light">
              <Icon name="users" size={28} />
            </span>
            <h2 className="mt-4 text-lg font-semibold text-white">No players yet</h2>
            <p className="mt-1 max-w-md text-sm text-slate-400">
              Players appear here once they register for a tournament.
            </p>
          </div>
        ) : (
          <div className="card overflow-hidden p-0">
            <div className="hidden grid-cols-[2fr_1fr_1fr_1fr_auto] gap-4 border-b border-white/10 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-400 md:grid">
              <span>Player</span>
              <span className="text-center">Tournaments</span>
              <span className="text-center">Confirmed</span>
              <span>Last active</span>
              <span className="text-right">Profile</span>
            </div>
            {players.map((p) => (
              <div
                key={p.id}
                className="flex flex-col gap-3 border-b border-white/10 px-5 py-4 last:border-b-0 md:grid md:grid-cols-[2fr_1fr_1fr_1fr_auto] md:items-center md:gap-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand/20 text-sm font-bold text-white">
                    {p.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.avatarUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      (p.displayName ?? p.username ?? "P").charAt(0).toUpperCase()
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{p.displayName ?? p.username ?? "Player"}</p>
                    <p className="truncate text-xs text-slate-500">
                      {p.username ? `@${p.username}` : ""}{p.country ? `${p.username ? " · " : ""}${p.country}` : ""}
                    </p>
                  </div>
                </div>
                <span className="text-sm text-slate-300 md:text-center">
                  <span className="text-slate-500 md:hidden">Tournaments: </span>{p.tournaments}
                </span>
                <span className="text-sm text-slate-300 md:text-center">
                  <span className="text-slate-500 md:hidden">Confirmed: </span>{p.confirmed}
                </span>
                <span className="text-sm text-slate-400">
                  <span className="text-slate-500 md:hidden">Last active: </span>{fmtDate(p.lastActive)}
                </span>
                <div className="md:flex md:justify-end">
                  <Link href={`/admin/players/${p.id}`} className="text-xs font-semibold text-brand-light hover:text-white">
                    Manage
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
