import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { canManageTournament, getCurrentRole } from "@/lib/roles";
import { getAdminTournament, getTournamentRegistrations, getTournamentFinance, getAssignableAdmins } from "@/lib/adminGaming";
import { getMatches, getStandings, effectiveStatus, STATUS_LABEL, computeForm } from "@/lib/tournaments";
import { statusBadgeClass, gameLabel } from "@/components/TournamentCard";
import { StandingsTable } from "@/components/StandingsTable";
import { TournamentForm } from "@/components/TournamentForm";
import { TabLink } from "@/components/TabLink";
import { DeleteTournamentButton } from "@/components/DeleteTournamentButton";
import { Icon, type IconName } from "@/components/Icon";
import { formatNaira } from "@/lib/format";
import {
  saveTournament,
  previewTournament,
  publishTournament,
  assignAdmin,
  confirmRegistration,
  rejectRegistration,
  generateFixtures,
  recordResult,
  addLedgerEntry,
  deleteLedgerEntry,
} from "../actions";
import { getActiveGames } from "@/lib/tournaments";
import { formatLabel } from "@/lib/gameConfig";

export const dynamic = "force-dynamic";

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "registrations", label: "Registrations" },
  { key: "fixtures", label: "Fixtures & Results" },
  { key: "finance", label: "Finance" },
  { key: "settings", label: "Settings" },
];

const INPUT = "w-full rounded-xl border border-slate-200 bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

function FinanceStat({ icon, label, value, accent }: { icon: IconName; label: string; value: string; accent?: string }) {
  return (
    <div className="card p-4">
      <span className={`flex h-9 w-9 items-center justify-center rounded-xl bg-brand/15 ${accent ?? "text-brand-light"}`}>
        <Icon name={icon} size={18} />
      </span>
      <p className="mt-2 text-xl font-extrabold text-navy">{value}</p>
      <p className="text-[11px] uppercase tracking-wide text-slate-500">{label}</p>
    </div>
  );
}

export default async function ManageTournamentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; ok?: string; error?: string; published?: string }>;
}) {
  const { id } = await params;
  const { tab: rawTab, ok, error, published } = await searchParams;
  const tab = TABS.some((t) => t.key === rawTab) ? rawTab! : "overview";

  if (!(await canManageTournament(id))) redirect("/admin");
  const t = await getAdminTournament(id);
  if (!t) notFound();

  const role = await getCurrentRole();
  const st = effectiveStatus(t);

  const [registrations, finance, matches, standings, admins, games] = await Promise.all([
    getTournamentRegistrations(id),
    getTournamentFinance(id),
    getMatches(id),
    getStandings(id),
    role.isSuperAdmin ? getAssignableAdmins() : Promise.resolve([]),
    getActiveGames(),
  ]);

  const rounds = new Map<number, typeof matches>();
  for (const m of matches) {
    const arr = rounds.get(m.round) ?? [];
    arr.push(m);
    rounds.set(m.round, arr);
  }

  return (
    <div className="bg-surface min-h-[70vh]">
      {/* Hero header */}
      <div className="relative overflow-hidden border-b border-white/10 bg-navy">
        {(t.banner_url || t.poster_url) && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={t.banner_url ?? t.poster_url ?? ""}
              alt=""
              className="absolute inset-0 h-full w-full object-cover opacity-30"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-navy via-navy/85 to-navy/40" />
          </>
        )}
        <div className="container-content relative py-8">
          <Link href="/admin/tournaments" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-300 hover:text-white">
            <Icon name="arrow-right" size={14} className="rotate-180" /> Tournaments
          </Link>
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/15 bg-white/5 text-brand-light">
              {t.poster_url || t.banner_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={t.poster_url ?? t.banner_url ?? ""} alt="" className="h-full w-full object-cover" />
              ) : (
                <Icon name="trophy" size={26} />
              )}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="heading-title text-2xl text-white sm:text-3xl">{t.name}</h1>
                <span className={statusBadgeClass(st)}>
                  {st === "LIVE" && <span className="mr-1 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-current" />}
                  {STATUS_LABEL[st]}
                </span>
                {t.featured && <span className="badge-brand">Featured</span>}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-300">
                <span className="flex items-center gap-1.5">
                  <Icon name="gamepad" size={14} className="text-brand-light" /> {gameLabel(t.game_slug)}
                </span>
                <span>{formatLabel(t.format)}</span>
                <span className="flex items-center gap-1.5">
                  <Icon name="users" size={14} className="text-brand-light" /> {finance.totalPlayers} player
                  {finance.totalPlayers === 1 ? "" : "s"}
                </span>
                <Link
                  href={`/arena/${t.slug ?? t.id}`}
                  target="_blank"
                  className="inline-flex items-center gap-1 text-brand-light hover:underline"
                >
                  View public page <Icon name="arrow-right" size={13} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="container-content py-8">
        {/* Tabs */}
        <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-white/10">
          {TABS.map((tb) => (
            <TabLink key={tb.key} href={`/admin/tournaments/${id}?tab=${tb.key}`} active={tab === tb.key}>
              {tb.label}
            </TabLink>
          ))}
        </div>

        {published && (
          <div className="mb-5 rounded-xl border border-success/30 bg-success/10 p-3 text-sm text-[#4ade80]">
            Tournament published. It is now live on the Arena.{" "}
            <Link href={`/arena/${t.slug ?? t.id}`} target="_blank" className="font-semibold underline">
              View public page
            </Link>
          </div>
        )}
        {ok && !published && (
          <div className="mb-5 rounded-xl border border-success/30 bg-success/10 p-3 text-sm text-[#4ade80]">Saved.</div>
        )}
        {error && (
          <div className="mb-5 rounded-xl border border-danger/30 bg-danger/10 p-3 text-sm text-[#f87171]">{error}</div>
        )}

        {/* -------- OVERVIEW -------- */}
        {tab === "overview" && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FinanceStat icon="users" label="Confirmed players" value={String(finance.totalPlayers)} />
            <FinanceStat icon="clock" label="Pending registrations" value={String(finance.pendingPayments)} accent="text-pending" />
            <FinanceStat icon="coin" label="Registration revenue" value={formatNaira(finance.registrationRevenue)} accent="text-[#4ade80]" />
            <FinanceStat icon="chart" label="Net profit" value={formatNaira(finance.netProfit)} accent={finance.netProfit >= 0 ? "text-[#4ade80]" : "text-[#f87171]"} />
            <div className="sm:col-span-2 lg:col-span-4">
              <div className="card p-6">
                <h2 className="mb-3 font-bold text-navy">Quick actions</h2>
                <div className="flex flex-wrap gap-3">
                  <Link href={`/admin/tournaments/${id}?tab=registrations`} className="btn-secondary">Review registrations</Link>
                  <Link href={`/admin/tournaments/${id}?tab=fixtures`} className="btn-secondary">Fixtures & results</Link>
                  <Link href={`/admin/tournaments/${id}?tab=finance`} className="btn-secondary">Finance</Link>
                  <Link href={`/admin/tournaments/${id}?tab=settings`} className="btn-secondary">Edit settings</Link>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* -------- REGISTRATIONS -------- */}
        {tab === "registrations" && (
          <div className="space-y-3">
            {registrations.length === 0 ? (
              <div className="card p-8 text-center text-sm text-slate-500">No registrations yet.</div>
            ) : (
              registrations.map((r) => (
                <div key={r.id} id={`reg-${r.id}`} className="card flex flex-wrap items-center gap-4 p-4 scroll-mt-24 target:ring-2 target:ring-brand">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-b from-brand to-[#1741B6] text-sm font-bold text-white">
                    {r.player?.avatar_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={r.player.avatar_url} alt="" className="h-full w-full object-cover" />
                    ) : (
                      (r.player?.display_name ?? "G").charAt(0)
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-navy">
                      {r.player?.display_name ?? "G2X Player"}
                      {r.game_username && <span className="ml-2 text-xs font-normal text-slate-500">IGN: {r.game_username}</span>}
                    </p>
                    <p className="text-xs text-slate-500">
                      {[
                        r.team_name,
                        [r.reg_state, r.reg_country].filter(Boolean).join(", ") || null,
                        r.registration_fee > 0 ? `Fee ${formatNaira(r.registration_fee)} · Ref: ${r.payment_reference ?? "—"}` : "Free entry",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  {r.receipt_url && (
                    <a
                      href={r.receipt_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-navy/40 px-3 py-2 text-xs font-semibold text-brand-light hover:border-brand/40"
                    >
                      <Icon name="image" size={14} /> Receipt
                    </a>
                  )}
                  <span
                    className={
                      r.status === "confirmed" ? "badge-success" : r.status === "rejected" ? "badge-danger" : "badge-pending"
                    }
                  >
                    {r.status}
                  </span>
                  {r.status === "pending" && (
                    <div className="flex gap-2">
                      <form action={confirmRegistration}>
                        <input type="hidden" name="tournament_id" value={id} />
                        <input type="hidden" name="reg_id" value={r.id} />
                        <input type="hidden" name="registration_fee" value={r.registration_fee} />
                        <button className="btn-primary px-4 py-2 text-xs">Confirm</button>
                      </form>
                      <form action={rejectRegistration}>
                        <input type="hidden" name="tournament_id" value={id} />
                        <input type="hidden" name="reg_id" value={r.id} />
                        <button className="btn-secondary px-4 py-2 text-xs">Reject</button>
                      </form>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* -------- FIXTURES & RESULTS -------- */}
        {tab === "fixtures" && (
          <div className="space-y-6">
            {matches.length === 0 ? (
              <div className="card flex flex-col items-center justify-center py-12 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/15 text-brand-light">
                  <Icon name="calendar" size={24} />
                </span>
                <h3 className="mt-3 font-semibold text-navy">No fixtures yet</h3>
                <p className="mt-1 max-w-sm text-sm text-slate-500">
                  Generate a round-robin schedule from your {finance.totalPlayers} confirmed player
                  {finance.totalPlayers === 1 ? "" : "s"}.
                </p>
                <form action={generateFixtures} className="mt-5">
                  <input type="hidden" name="tournament_id" value={id} />
                  <button className="btn-primary">Generate fixtures</button>
                </form>
              </div>
            ) : (
              [...rounds.entries()].map(([round, list]) => (
                <div key={round}>
                  <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-brand-light">Matchday {round}</h3>
                  <div className="space-y-2.5">
                    {list.map((m) => (
                      <form
                        key={m.id}
                        id={`match-${m.id}`}
                        action={recordResult}
                        className="card flex flex-wrap items-center gap-3 p-4 scroll-mt-24 target:ring-2 target:ring-brand"
                      >
                        <input type="hidden" name="tournament_id" value={id} />
                        <input type="hidden" name="match_id" value={m.id} />
                        <span className="min-w-0 flex-1 truncate text-right text-sm font-semibold text-navy">
                          {m.home?.display_name ?? "TBD"}
                        </span>
                        <input
                          type="number"
                          name="home_score"
                          min={0}
                          defaultValue={m.home_score ?? ""}
                          className="w-14 rounded-lg border border-slate-200 bg-surface px-2 py-2 text-center text-sm outline-none focus:border-brand"
                        />
                        <span className="text-xs text-slate-500">vs</span>
                        <input
                          type="number"
                          name="away_score"
                          min={0}
                          defaultValue={m.away_score ?? ""}
                          className="w-14 rounded-lg border border-slate-200 bg-surface px-2 py-2 text-center text-sm outline-none focus:border-brand"
                        />
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-navy">
                          {m.away?.display_name ?? "TBD"}
                        </span>
                        <button className="btn-primary px-4 py-2 text-xs">
                          {m.status === "completed" ? "Update" : "Save"}
                        </button>
                      </form>
                    ))}
                  </div>
                </div>
              ))
            )}

            {standings.length > 0 && (
              <div>
                <h3 className="mb-3 mt-8 font-bold text-navy">Live standings</h3>
                <StandingsTable rows={standings} form={computeForm(matches)} />
              </div>
            )}
          </div>
        )}

        {/* -------- FINANCE -------- */}
        {tab === "finance" && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <FinanceStat icon="coin" label="Total revenue" value={formatNaira(finance.totalRevenue)} accent="text-[#4ade80]" />
              <FinanceStat icon="tag" label="Total expenses" value={formatNaira(finance.totalExpenses)} accent="text-[#f87171]" />
              <FinanceStat icon="chart" label="Net profit" value={formatNaira(finance.netProfit)} accent={finance.netProfit >= 0 ? "text-[#4ade80]" : "text-[#f87171]"} />
              <FinanceStat icon="users" label="Paid registrations" value={String(finance.paidRegistrations)} />
            </div>

            <div className="card p-6">
              <h2 className="mb-1 font-bold text-navy">Registration revenue</h2>
              <p className="text-sm text-slate-500">
                {finance.totalPlayers} confirmed player{finance.totalPlayers === 1 ? "" : "s"} ·{" "}
                <span className="font-semibold text-navy">{formatNaira(finance.registrationRevenue)}</span> collected
              </p>
            </div>

            {/* Add income / expense */}
            <div className="card p-6">
              <h2 className="mb-4 font-bold text-navy">Add income or expense</h2>
              <form action={addLedgerEntry} className="grid gap-3 sm:grid-cols-5">
                <input type="hidden" name="tournament_id" value={id} />
                <select name="direction" className={INPUT} defaultValue="expense">
                  <option value="expense">Expense</option>
                  <option value="income">Income</option>
                </select>
                <input name="category" placeholder="Category (trophy, venue…)" className={`${INPUT} sm:col-span-1`} />
                <input name="description" placeholder="Description" className={`${INPUT} sm:col-span-2`} />
                <input type="number" name="amount" min={0} placeholder="₦ Amount" className={INPUT} required />
                <div className="sm:col-span-5">
                  <button className="btn-primary">Add entry</button>
                </div>
              </form>
            </div>

            {/* Ledger */}
            {finance.ledger.length > 0 && (
              <div className="card overflow-hidden p-0">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-sm">
                    <thead>
                      <tr className="border-b border-white/10 bg-white/5 text-left text-[11px] uppercase tracking-wide text-slate-400">
                        <th className="px-4 py-3">Type</th>
                        <th className="px-4 py-3">Category</th>
                        <th className="px-4 py-3">Description</th>
                        <th className="px-4 py-3 text-right">Amount</th>
                        <th className="px-4 py-3"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {finance.ledger.map((l) => (
                        <tr key={l.id}>
                          <td className="px-4 py-3">
                            <span className={l.direction === "income" ? "badge-success" : "badge-danger"}>{l.direction}</span>
                          </td>
                          <td className="px-4 py-3 text-slate-300">{l.category ?? "—"}</td>
                          <td className="px-4 py-3 text-slate-300">{l.description ?? "—"}</td>
                          <td className="px-4 py-3 text-right font-semibold text-navy">{formatNaira(l.amount)}</td>
                          <td className="px-4 py-3 text-right">
                            <form action={deleteLedgerEntry}>
                              <input type="hidden" name="tournament_id" value={id} />
                              <input type="hidden" name="entry_id" value={l.id} />
                              <button className="text-xs text-slate-500 hover:text-[#f87171]">Delete</button>
                            </form>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* -------- SETTINGS -------- */}
        {tab === "settings" && (
          <div className="space-y-6">
            {role.isSuperAdmin && (
              <div className="card p-6">
                <h2 className="mb-3 font-bold text-navy">Assigned admin</h2>
                <form action={assignAdmin} className="flex flex-wrap items-end gap-3">
                  <input type="hidden" name="id" value={id} />
                  <select name="assigned_admin_id" defaultValue={t.assigned_admin_id ?? ""} className={`${INPUT} max-w-xs`}>
                    <option value="">— Me (Super Admin) —</option>
                    {admins.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.display_name ?? a.username ?? a.id.slice(0, 8)}
                      </option>
                    ))}
                  </select>
                  <button className="btn-secondary">Update assignment</button>
                </form>
              </div>
            )}
            <TournamentForm
              saveAction={saveTournament}
              previewAction={previewTournament}
              publishAction={publishTournament}
              defaults={t}
              games={games}
              admins={admins}
              isSuper={role.isSuperAdmin}
            />

            {role.isSuperAdmin && (
              <div className="card border-danger/30 p-6">
                <h2 className="flex items-center gap-2 font-bold text-[#f87171]">
                  <Icon name="warning" size={18} /> Danger zone
                </h2>
                <p className="mt-1.5 max-w-xl text-sm text-slate-400">
                  Deleting this tournament permanently removes it along with all of its registrations, fixtures,
                  results and finance records. This cannot be undone.
                </p>
                <div className="mt-4">
                  <DeleteTournamentButton id={t.id} name={t.name} full />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
