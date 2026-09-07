import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { getCurrentRole } from "@/lib/roles";
import { getAdminTournaments } from "@/lib/adminGaming";
import { effectiveStatus, STATUS_LABEL } from "@/lib/tournaments";
import { statusBadgeClass, gameLabel } from "@/components/TournamentCard";
import { DeleteTournamentButton } from "@/components/DeleteTournamentButton";
import { formatNaira } from "@/lib/format";
import { Icon, type IconName } from "@/components/Icon";

export const dynamic = "force-dynamic";
export const metadata = { title: "Tournaments · Admin" };

function StatCell({
  icon,
  label,
  value,
  accent,
}: {
  icon: IconName;
  label: string;
  value: number | string;
  accent?: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4">
      <span className={`flex h-10 w-10 items-center justify-center rounded-xl bg-brand/15 ${accent ?? "text-brand-light"}`}>
        <Icon name={icon} size={18} />
      </span>
      <div>
        <p className={`text-2xl font-extrabold leading-none ${accent ?? "text-navy"}`}>{value}</p>
        <p className="mt-1 text-[11px] uppercase tracking-wide text-slate-500">{label}</p>
      </div>
    </div>
  );
}

export default async function AdminTournamentsPage({
  searchParams,
}: {
  searchParams: Promise<{ deleted?: string }>;
}) {
  await requireAdmin();
  const role = await getCurrentRole();
  const tournaments = await getAdminTournaments();
  const { deleted } = await searchParams;

  // Live counts for the overview strip.
  const counts = { total: tournaments.length, live: 0, open: 0, upcoming: 0, completed: 0 };
  for (const t of tournaments) {
    const st = effectiveStatus(t);
    if (st === "LIVE") counts.live++;
    else if (st === "REGISTRATION_OPEN" || st === "REGISTRATION_CLOSING_SOON") counts.open++;
    else if (st === "UPCOMING") counts.upcoming++;
    else if (st === "COMPLETED") counts.completed++;
  }

  return (
    <div className="bg-surface min-h-[70vh]">
      {/* Header */}
      <div className="border-b border-slate-100 bg-white">
        <div className="container-content flex flex-wrap items-end justify-between gap-4 py-8">
          <div>
            <Link href="/admin" className="mb-2 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy">
              <Icon name="arrow-right" size={14} className="rotate-180" /> Admin
            </Link>
            <h1 className="heading-title text-3xl text-navy">Tournaments</h1>
            <p className="mt-1 text-sm text-slate-500">
              {role.isSuperAdmin ? "Create, manage and remove every G2X competition." : "Tournaments assigned to you."}
            </p>
          </div>
          {role.isSuperAdmin && (
            <Link href="/admin/tournaments/new" className="btn-primary">
              <Icon name="trophy" size={16} /> Create tournament
            </Link>
          )}
        </div>
      </div>

      <div className="container-content space-y-8 py-8">
        {deleted && (
          <div className="rounded-xl border border-success/30 bg-success/10 p-3 text-sm text-[#4ade80]">
            Tournament deleted.
          </div>
        )}

        {/* Overview strip */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCell icon="trophy" label="Total" value={counts.total} />
          <StatCell icon="swords" label="Live now" value={counts.live} accent="text-[#4ade80]" />
          <StatCell icon="calendar" label="Registration open" value={counts.open} accent="text-brand-light" />
          <StatCell icon="medal" label="Completed" value={counts.completed} accent="text-slate-300" />
        </div>

        {/* Grid */}
        {tournaments.length === 0 ? (
          <div className="card flex flex-col items-center justify-center py-16 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand/15 text-brand-light">
              <Icon name="trophy" size={28} />
            </span>
            <h2 className="mt-4 text-lg font-semibold text-navy">No tournaments yet</h2>
            <p className="mt-1 max-w-md text-sm text-slate-500">
              {role.isSuperAdmin
                ? "Create your first G2X tournament and it will appear across the platform instantly."
                : "You have no tournaments assigned yet."}
            </p>
            {role.isSuperAdmin && (
              <Link href="/admin/tournaments/new" className="btn-primary mt-6">
                Create tournament
              </Link>
            )}
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {tournaments.map((t) => {
              const st = effectiveStatus(t);
              const cover = t.poster_url || t.banner_url;
              const location = [t.state, t.country].filter(Boolean).join(", ") || t.region || null;
              const prize =
                t.prize_type === "cash" && t.prize_pool
                  ? formatNaira(t.prize_pool)
                  : t.prize_description || (t.prize_type ? t.prize_type.replace(/_/g, " ") : "—");
              return (
                <div key={t.id} className="card group flex flex-col overflow-hidden p-0">
                  {/* Cover */}
                  <Link href={`/admin/tournaments/${t.id}`} className="block">
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-navy">
                      {cover ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={cover} alt="" className="h-full w-full object-cover transition group-hover:scale-[1.03]" />
                      ) : (
                        <div className="grid-lines flex h-full w-full items-center justify-center">
                          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand/15 text-brand-light">
                            <Icon name="trophy" size={26} />
                          </span>
                        </div>
                      )}
                      <span className="absolute left-3 top-3">
                        <span className={statusBadgeClass(st)}>
                          {st === "LIVE" && (
                            <span className="mr-1 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
                          )}
                          {STATUS_LABEL[st]}
                        </span>
                      </span>
                      <span className="absolute right-3 top-3 flex items-center gap-1.5">
                        {t.featured && <span className="badge-brand">Featured</span>}
                        <span className="badge bg-black/50 text-white backdrop-blur">{gameLabel(t.game_slug)}</span>
                      </span>
                    </div>
                  </Link>

                  {/* Body */}
                  <div className="flex flex-1 flex-col p-4">
                    <Link href={`/admin/tournaments/${t.id}`}>
                      <h3 className="font-bold text-navy group-hover:text-brand-light">{t.name}</h3>
                    </Link>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                      {location && (
                        <span className="flex items-center gap-1">
                          <Icon name="pin" size={13} className="text-brand-light" /> {location}
                        </span>
                      )}
                      {t.starts_at && (
                        <span className="flex items-center gap-1">
                          <Icon name="calendar" size={13} className="text-brand-light" />
                          {new Date(t.starts_at).toLocaleDateString("en-NG", { day: "numeric", month: "short" })}
                        </span>
                      )}
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-3 border-t border-white/10 pt-3">
                      <div>
                        <p className="text-[11px] uppercase tracking-wide text-slate-500">Prize</p>
                        <p className="truncate font-semibold text-[#4ade80]">{prize}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-[11px] uppercase tracking-wide text-slate-500">Entry</p>
                        <p className="font-semibold text-navy">
                          {t.registration_fee > 0 ? formatNaira(t.registration_fee) : "Free"}
                        </p>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="mt-4 flex items-center gap-2">
                      <Link
                        href={`/admin/tournaments/${t.id}`}
                        className="btn-primary flex-1 justify-center px-3 py-2 text-xs"
                      >
                        <Icon name="gear" size={14} /> Manage
                      </Link>
                      <Link
                        href={`/arena/${t.slug ?? t.id}`}
                        target="_blank"
                        className="btn-secondary px-3 py-2 text-xs"
                      >
                        View
                      </Link>
                      {role.isSuperAdmin && <DeleteTournamentButton id={t.id} name={t.name} />}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
