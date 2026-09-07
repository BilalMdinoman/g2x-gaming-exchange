import Link from "next/link";
import { requireSuperAdmin, getCurrentRole } from "@/lib/roles";
import { getAdmins } from "@/lib/adminGaming";
import { getAllPlayers } from "@/lib/players";
import { AdminRowActions, AddAdminForm } from "@/components/AdminManageActions";
import { Icon } from "@/components/Icon";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admins · Admin" };

export default async function AdminAdminsPage() {
  await requireSuperAdmin();
  const [admins, me, players] = await Promise.all([getAdmins(), getCurrentRole(), getAllPlayers()]);
  const superCount = admins.filter((a) => a.isSuper).length;

  return (
    <div className="min-h-[70vh] bg-surface">
      <div className="border-b border-slate-100 bg-white">
        <div className="container-content py-8">
          <Link href="/admin" className="mb-2 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy">
            <Icon name="arrow-right" size={14} className="rotate-180" /> Admin
          </Link>
          <h1 className="text-2xl font-bold text-navy">Admins</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage the G2X admin team. <span className="font-semibold text-navy">{admins.length}</span> admin{admins.length === 1 ? "" : "s"} · <span className="font-semibold text-navy">{superCount}</span> super.
          </p>
        </div>
      </div>

      <div className="container-content space-y-6 py-8">
        <AddAdminForm players={players} />

        <div className="card overflow-hidden p-0">
          <div className="border-b border-white/10 px-5 py-4">
            <h2 className="font-display text-sm font-semibold uppercase tracking-[0.12em] text-white">The Team</h2>
          </div>
          {admins.length === 0 ? (
            <p className="py-14 text-center text-sm text-slate-400">No admins yet.</p>
          ) : (
            admins.map((a) => (
              <div key={a.id} className="flex flex-col gap-3 border-b border-white/10 px-5 py-4 last:border-b-0 md:flex-row md:items-center md:justify-between md:gap-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand/20 text-sm font-bold text-white">
                    {a.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={a.avatarUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      (a.displayName ?? a.username ?? "A").charAt(0).toUpperCase()
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 truncate text-sm font-semibold text-white">
                      {a.displayName ?? a.username ?? "Admin"}
                      {a.isSuper ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-brand/15 px-2 py-0.5 text-[10px] font-semibold text-brand-light"><Icon name="shield" size={10} /> Super</span>
                      ) : (
                        <span className="rounded-md bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-slate-400">Admin</span>
                      )}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {a.username ? `@${a.username}` : ""}
                      {a.assigned.length > 0
                        ? `${a.username ? " · " : ""}${a.assigned.length} tournament${a.assigned.length > 1 ? "s" : ""} assigned`
                        : a.isSuper ? `${a.username ? " · " : ""}All tournaments` : `${a.username ? " · " : ""}No tournaments assigned`}
                    </p>
                  </div>
                </div>
                <AdminRowActions adminId={a.id} isSuper={a.isSuper} self={a.id === me.userId} />
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
