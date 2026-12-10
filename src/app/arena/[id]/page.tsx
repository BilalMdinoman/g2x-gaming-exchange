import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getTournamentById,
  getTournamentForPreview,
  getRegistrationCount,
  getMyRegistration,
  getTournamentPlayers,
  effectiveStatus,
  STATUS_LABEL,
  type TournamentPlayer,
} from "@/lib/tournaments";
import { canManageTournament } from "@/lib/roles";
import { formatLabel, formatFields } from "@/lib/gameConfig";
import { createClient } from "@/lib/supabase/server";
import { formatNaira } from "@/lib/format";
import { Countdown } from "@/components/Countdown";
import { gameLabel } from "@/components/TournamentCard";
import { Icon, type IconName } from "@/components/Icon";

export const dynamic = "force-dynamic";

const FORMAT_LABEL: Record<string, string> = {
  single_elim: "Knockout",
  double_elim: "Double Elimination",
  round_robin: "Round Robin",
  group_knockout: "Groups + Knockout",
  league: "League",
  swiss: "Swiss",
  custom: "Custom",
};

const OVERVIEW_CHECKS = [
  "Fair Play & Respect",
  "No Cheating or Exploits",
  "Stable Internet Connection Required",
  "Follow All Tournament Rules",
  "Decisions by Admins are Final",
];

function fmtDate(s: string | null, withTime = false) {
  if (!s) return "TBA";
  const d = new Date(s);
  if (isNaN(d.getTime())) return "TBA";
  const date = d.toLocaleDateString("en-NG", { day: "2-digit", month: "short", year: "numeric" });
  if (!withTime) return date;
  const time = d.toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit", hour12: true });
  return `${date} - ${time}`;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTournamentById(id);
  if (!t) return { title: "Tournament" };
  return { title: `${t.name} — G2X Arena`, description: t.description ?? undefined };
}

function StatCell({ icon, label, value, sub, tint = "text-brand-light", box = "bg-brand/15" }: {
  icon: IconName;
  label: string;
  value: string;
  sub: string;
  tint?: string;
  box?: string;
}) {
  return (
    <div className="flex items-center gap-2.5 px-3 py-3.5">
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${box} ${tint}`}>
        <Icon name={icon} size={16} />
      </span>
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        <p className={`text-sm font-bold leading-tight ${tint === "text-success" ? "text-success" : "text-white"}`}>{value}</p>
        <p className="truncate text-[11px] text-slate-500">{sub}</p>
      </div>
    </div>
  );
}

function Panel({ icon, title, action, children }: { icon: IconName; title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="card p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-display text-sm font-semibold uppercase tracking-[0.12em] text-white">
          <Icon name={icon} size={15} className="text-brand-light" /> {title}
        </h2>
        {action}
      </div>
      {children}
    </div>
  );
}

function FormatRow({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-b border-white/5 py-2.5 text-sm last:border-b-0">
      <span className="flex items-center gap-2 text-slate-400">
        <Icon name={icon} size={14} className="text-brand-light" /> {label}
      </span>
      <span className="text-right font-semibold text-white">{value}</span>
    </div>
  );
}

const TAB_ORDER = ["overview", "format", "schedule", "participants"] as const;
type TabKey = (typeof TAB_ORDER)[number];

export default async function TournamentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; preview?: string }>;
}) {
  const { id } = await params;
  const { tab: rawTab, preview: rawPreview } = await searchParams;
  const isPreview = rawPreview === "1";

  // Preview (spec §15) renders the REAL public page from draft/unpublished
  // data for the managing admin. Same component ⇒ preview can't drift.
  const t = isPreview ? await getTournamentForPreview(id) : await getTournamentById(id);
  if (!t) notFound();
  if (isPreview && !(await canManageTournament(t.id))) notFound();

  const [regCount, myReg, roster, { data: { user } }] = await Promise.all([
    getRegistrationCount(t.id),
    getMyRegistration(t.id),
    getTournamentPlayers(t.id),
    (await createClient()).auth.getUser(),
  ]);

  const st = effectiveStatus(t);

  const slug = t.slug ?? t.id;
  const region = [t.state, t.country].filter(Boolean).join(", ") || t.region || "Online";
  const gameName = gameLabel(t.game_slug);
  const formatName = formatLabel(t.format);

  // Admin-configured game/format match settings, resolved to friendly labels.
  const settingsObj = (t.settings ?? {}) as Record<string, unknown>;
  const matchSettings = formatFields(t.game_slug, t.format)
    .map((f) => {
      const raw = settingsObj[f.key];
      if (raw === undefined || raw === null || raw === "") return null;
      let value: string;
      if (f.type === "toggle") value = raw ? "Yes" : "No";
      else if (f.type === "select") value = f.options?.find((o) => o.value === String(raw))?.label ?? String(raw);
      else value = String(raw);
      return { label: f.label, value };
    })
    .filter((x): x is { label: string; value: string } => x !== null);
  const feeLabel = t.registration_fee > 0 ? formatNaira(t.registration_fee) : "Free";
  // Demo build: keep the "Registration Ends In" countdown visible for any
  // tournament that hasn't finished. When the seeded deadline has already
  // lapsed (relative demo dates go stale), fall back to a rolling 3-day window
  // so the countdown section always matches the design.
  const showReg = st !== "COMPLETED" && st !== "CANCELLED" && st !== "REGISTRATION_CLOSED";
  const regDeadline =
    t.registration_closes_at && Date.parse(t.registration_closes_at) > Date.now()
      ? t.registration_closes_at
      : new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
  const canRegister = showReg && !myReg;

  // Real confirmed players only (empty state shows when there are none).
  const showRoster = roster;
  const filled = roster.length > 0 ? roster.length : regCount;
  const maxSlots = Math.max(t.max_players, filled);
  const fillPct = Math.min(100, Math.round((filled / Math.max(1, maxSlots)) * 100));

  // Prize split (60 / 28 / 12) — matches the reference breakdown.
  const pool = t.prize_type === "cash" && t.prize_pool ? t.prize_pool : 0;
  const prizeSplit = pool
    ? [
        { place: "1st Place", amount: formatNaira(Math.round(pool * 0.6)) },
        { place: "2nd Place", amount: formatNaira(Math.round(pool * 0.28)) },
        { place: "3rd Place", amount: formatNaira(Math.round(pool * 0.12)) },
      ]
    : [];

  // Tabs — exactly the four from the design.
  const TABS: { key: TabKey; label: string }[] = [
    { key: "overview", label: "Overview" },
    { key: "format", label: "Format & Rules" },
    { key: "schedule", label: "Schedule" },
    { key: "participants", label: `Participants (${filled})` },
  ];
  const valid = new Set(TABS.map((x) => x.key));
  const tab: TabKey = rawTab && valid.has(rawTab as TabKey) ? (rawTab as TabKey) : "overview";

  const schedule = [
    { dot: "bg-success", label: "Registration Opens", value: fmtDate(t.registration_opens_at, true) },
    { dot: "bg-pending", label: "Registration Closes", value: fmtDate(t.registration_closes_at, true) },
    { dot: "bg-brand", label: "Tournament Begins", value: fmtDate(t.starts_at, true) },
    { dot: "bg-[#a855f7]", label: "League Stage Ends", value: fmtDate(t.ends_at) },
    { dot: "bg-[#F5B301]", label: "Final & Grand Final", value: fmtDate(t.ends_at) },
  ];

  const tabHref = (k: TabKey) => `/arena/${slug}?tab=${k}`;

  // JOIN CTA — shared by the sidebar registration card.
  const joinCta = isPreview ? (
    <button disabled className="btn-primary w-full cursor-not-allowed justify-center opacity-60">
      Registration disabled in preview
    </button>
  ) : myReg ? (
    <div className="space-y-2">
      <div
        className={`flex w-full items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-semibold ${
          myReg.status === "confirmed"
            ? "border-success/30 bg-success/10 text-[#4ade80]"
            : myReg.status === "rejected"
            ? "border-danger/30 bg-danger/10 text-[#f87171]"
            : "border-pending/30 bg-pending/10 text-pending"
        }`}
      >
        <Icon name={myReg.status === "confirmed" ? "check" : myReg.status === "rejected" ? "close" : "clock"} size={15} />
        {myReg.status === "confirmed" ? "You're Registered" : myReg.status === "rejected" ? "Not Approved" : "Pending Review"}
      </div>
      {myReg.status === "confirmed" ? (
        <Link href={`/arena/${slug}/hub`} className="btn-primary w-full justify-center gap-2">
          Open Tournament Hub <Icon name="arrow-right" size={15} />
        </Link>
      ) : myReg.status === "pending" ? (
        <p className="text-center text-xs leading-relaxed text-slate-400">
          Private hub (fixtures, standings, results) unlocks after an admin confirms your registration.
        </p>
      ) : null}
    </div>
  ) : !user ? (
    <Link href={`/login?redirect=/arena/${slug}`} className="btn-primary w-full justify-center gap-2">
      Join Tournament <Icon name="arrow-right" size={15} />
    </Link>
  ) : canRegister ? (
    <Link href={`/arena/${slug}/register`} className="btn-primary w-full justify-center gap-2">
      Join Tournament <Icon name="arrow-right" size={15} />
    </Link>
  ) : (
    <button disabled className="btn-primary w-full cursor-not-allowed justify-center opacity-50">
      Registration Closed
    </button>
  );

  return (
    <div className="bg-surface min-h-screen">
      {isPreview && (
        <div className="sticky top-0 z-40 border-b border-pending/40 bg-pending/15 backdrop-blur">
          <div className="container-content flex flex-wrap items-center justify-between gap-3 py-2.5">
            <span className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-pending">
              <Icon name="warning" size={16} /> Preview — Not Published
            </span>
            <Link
              href={`/admin/tournaments/${t.id}?tab=settings`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-white underline"
            >
              <Icon name="arrow-right" size={13} className="rotate-180" /> Back to edit
            </Link>
          </div>
        </div>
      )}
      {/* breadcrumb */}
      <div className="container-content pt-5 text-xs text-slate-500">
        <Link href="/" className="hover:text-white">Home</Link>
        <span className="mx-1.5">›</span>
        <Link href="/arena" className="hover:text-white">Tournaments</Link>
        <span className="mx-1.5">›</span>
        <span className="text-slate-300">{t.name}</span>
      </div>

      {!isPreview && myReg?.status === "confirmed" && (
        <div className="container-content pb-2">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand/30 bg-brand/10 px-4 py-3">
            <p className="text-sm text-white">
              You are in <strong>{t.name}</strong>. Open the private hub for fixtures, standings, and match results.
            </p>
            <Link href={`/arena/${slug}/hub`} className="btn-primary shrink-0 px-4 py-2 text-sm">
              Tournament Hub
            </Link>
          </div>
        </div>
      )}

      {/* ================= HERO ================= */}
      <section className="container-content py-4">
        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-navy">
          {/* Immersive banner background — falls back to the G2X gaming banner. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={t.banner_url ?? t.poster_url ?? "/brand/g2x-hero.png"} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover opacity-40" />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-navy via-navy/90 to-navy/55" />
          <div className="relative grid gap-6 p-6 sm:p-8 lg:min-h-[230px] lg:grid-cols-[1fr_auto] lg:items-start">
            <div className="flex items-start gap-5">
              {(t.poster_url || t.banner_url) && (
                <span className="hidden h-24 w-24 shrink-0 overflow-hidden rounded-xl ring-1 ring-white/15 sm:block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={t.poster_url ?? t.banner_url ?? ""} alt="" className="h-full w-full object-cover" />
                </span>
              )}
              <div className="min-w-0">
                <h1 className="heading-title text-3xl text-white sm:text-4xl">{t.name}</h1>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                  <span className="badge-brand">{gameName}</span>
                  <span className="inline-flex items-center gap-1.5 text-slate-300">
                    <Icon name="users" size={14} /> {formatName} Tournament
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-slate-300">
                    <Icon name="pin" size={14} /> {region}
                  </span>
                </div>
                <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-300">
                  {t.description || `The biggest ${gameName} tournament in ${t.state || region}. Compete with the best players, prove your skills and become the ${t.name} Champion.`}
                </p>
              </div>
            </div>

            {/* registration countdown */}
            <div className="w-full lg:w-80">
              {showReg ? (
                <div className="rounded-xl border border-white/10 bg-navy/75 p-4 backdrop-blur-sm">
                  <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">Registration Ends In</p>
                  <Countdown target={regDeadline} />
                  <p className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold">
                    <span className="h-2 w-2 rounded-full bg-success" />
                    <span className="text-success">Registration Open</span>
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-white/10 bg-navy/75 p-4 backdrop-blur-sm">
                  <p className="mb-1.5 inline-flex items-center gap-1.5 text-sm font-semibold">
                    <span className="h-2 w-2 rounded-full bg-slate-500" />
                    <span className="text-slate-400">{STATUS_LABEL[st]}</span>
                  </p>
                  <p className="text-sm text-slate-300">
                    {st === "COMPLETED" ? "This tournament has ended." : "Registration is closed."}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ================= MAIN GRID ================= */}
      <section className="container-content grid gap-6 py-2 lg:grid-cols-3">
        {/* ---------- LEFT ---------- */}
        <div className="space-y-6 lg:col-span-2">
          {/* stat bar */}
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/5 sm:grid-cols-3 lg:grid-cols-6">
            <div className="bg-navy"><StatCell icon="coin" label="Entry Fee" value={feeLabel} sub="Per Player" /></div>
            <div className="bg-navy"><StatCell icon="gamepad" label="Game" value={gameName} sub="Console" /></div>
            <div className="bg-navy"><StatCell icon="users" label="Players" value={String(t.max_players)} sub="Max Slots" /></div>
            <div className="bg-navy"><StatCell icon="chart" label="Format" value={formatName} sub="Single Group" /></div>
            <div className="bg-navy"><StatCell icon="pin" label="Region" value={t.state || region} sub={t.country || "Nigeria"} /></div>
            <div className="bg-navy"><StatCell icon="shield" label="Status" value={showReg ? "Open" : STATUS_LABEL[st]} sub="For Registration" tint="text-success" box="bg-success/15" /></div>
          </div>

          {/* tabs */}
          <div className="border-b border-white/10">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1 overflow-x-auto">
              {TABS.map((tb) => {
                const active = tb.key === tab;
                return (
                  <Link
                    key={tb.key}
                    href={tabHref(tb.key)}
                    className={`relative whitespace-nowrap py-3 text-sm font-semibold transition-colors after:absolute after:-bottom-px after:left-0 after:h-0.5 after:rounded-full after:bg-brand-light after:transition-all ${
                      active ? "text-brand-light after:w-full" : "text-slate-400 after:w-0 hover:text-white"
                    }`}
                  >
                    {tb.label}
                  </Link>
                );
              })}
            </div>
          </div>

          {/* tab content */}
          {tab === "overview" && (
            <div className="grid gap-6 lg:grid-cols-3">
              <Panel icon="trophy" title="Tournament Overview">
                <p className="text-sm leading-relaxed text-slate-300">
                  {t.description || `${t.name} is an official ${gameName} tournament organized by G2X Gaming for players in ${t.state || region} and beyond. This is your chance to showcase your skills, compete against the best and win amazing prizes.`}
                </p>
                <ul className="mt-4 space-y-2">
                  {OVERVIEW_CHECKS.map((c) => (
                    <li key={c} className="flex items-center gap-2 text-sm text-slate-300">
                      <Icon name="check" size={15} className="text-success" /> {c}
                    </li>
                  ))}
                </ul>
                <button className="btn-secondary mt-5 w-full justify-center">Download Rules (PDF)</button>
              </Panel>

              <Panel icon="chart" title="Tournament Format">
                <FormatRow icon="chart" label="Format Type" value={formatName} />
                <FormatRow icon="users" label="Total Players" value={String(t.max_players)} />
                <FormatRow icon="flag" label="Groups" value="1 Group" />
                <FormatRow icon="swords" label="Matches Per Player" value={`${Math.max(1, t.max_players - 1)} Matches`} />
                <FormatRow icon="medal" label="Qualification" value="Top 4 qualify for Championship" />
                <FormatRow icon="scale" label="Tiebreaker" value="Points, GD, Goals" />
                <FormatRow icon="gamepad" label="Match Type" value="1v1" />
                <FormatRow icon="gamepad" label="Platform" value="PlayStation / Console" />
              </Panel>

              <Panel
                icon="calendar"
                title="Schedule"
                action={<Link href={tabHref("schedule")} className="text-xs font-semibold text-brand-light hover:text-white">View Full</Link>}
              >
                <div className="space-y-4">
                  {schedule.map((s) => (
                    <div key={s.label} className="flex items-start gap-3">
                      <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${s.dot}`} />
                      <div>
                        <p className="text-sm font-semibold text-white">{s.label}</p>
                        <p className="text-xs text-slate-400">{s.value}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <Link href={tabHref("schedule")} className="btn-secondary mt-5 flex w-full justify-center">View Full Schedule</Link>
              </Panel>
            </div>
          )}

          {tab === "format" && (
            <Panel icon="scale" title="Format & Rules">
              <div className="grid gap-4 sm:grid-cols-2">
                <FormatRow icon="chart" label="Format Type" value={formatName} />
                <FormatRow icon="users" label="Total Players" value={String(t.max_players)} />
                <FormatRow icon="swords" label="Matches Per Player" value={`${Math.max(1, t.max_players - 1)}`} />
                <FormatRow icon="gamepad" label="Match Type" value="1v1" />
              </div>
              {matchSettings.length > 0 && (
                <>
                  <h3 className="mb-2 mt-5 text-sm font-bold text-white">Match settings</h3>
                  <div className="grid gap-x-4 sm:grid-cols-2">
                    {matchSettings.map((m) => (
                      <FormatRow key={m.label} icon="gear" label={m.label} value={m.value} />
                    ))}
                  </div>
                </>
              )}
              <h3 className="mb-2 mt-5 text-sm font-bold text-white">Rules</h3>
              {t.rules ? (
                <p className="whitespace-pre-line text-sm leading-relaxed text-slate-300">{t.rules}</p>
              ) : (
                <ul className="space-y-2">
                  {OVERVIEW_CHECKS.map((c) => (
                    <li key={c} className="flex items-center gap-2 text-sm text-slate-300">
                      <Icon name="check" size={15} className="text-success" /> {c}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          )}

          {tab === "schedule" && (
            <Panel icon="calendar" title="Full Schedule">
              <div className="space-y-4">
                {schedule.map((s) => (
                  <div key={s.label} className="flex items-center gap-3">
                    <span className={`h-2.5 w-2.5 rounded-full ${s.dot}`} />
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-white">{s.label}</p>
                      <p className="text-xs text-slate-400">{s.value}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
          )}

          {tab === "participants" && (
            <Panel icon="users" title={`Participants (${filled})`}>
              {showRoster.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-400">No confirmed players yet.</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {showRoster.map((p: TournamentPlayer) => (
                    <Link key={p.player_id} href={`/players/${p.player_id}`} className="flex items-center gap-3 rounded-xl border border-white/10 bg-navy/40 p-3 transition hover:border-brand/40">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand/20 font-bold text-brand-light">
                        {p.avatar_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.avatar_url} alt="" className="h-full w-full object-cover" />
                        ) : (
                          (p.display_name || p.username || "P").charAt(0).toUpperCase()
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-white">{p.display_name || p.username || "Player"}</p>
                        <p className="truncate text-xs text-slate-500">{p.country || "G2X Player"}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </Panel>
          )}

          {/* ---------- REGISTERED PLAYERS ---------- */}
          <div>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-display text-sm font-semibold uppercase tracking-[0.12em] text-white">
                <Icon name="users" size={15} className="text-brand-light" /> Registered Players ({filled} / {maxSlots})
              </h2>
              <Link href={tabHref("participants")} className="text-xs font-semibold text-brand-light hover:text-white">View All</Link>
            </div>
            {showRoster.length === 0 ? (
              <div className="card py-8 text-center text-sm text-slate-400">No confirmed players yet — be the first to register.</div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {showRoster.slice(0, 5).map((p: TournamentPlayer) => (
                  <Link key={p.player_id} href={`/players/${p.player_id}`} className="card group overflow-hidden">
                    <div className="relative aspect-square w-full overflow-hidden bg-gradient-to-b from-brand/20 to-navy">
                      {p.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.avatar_url} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center font-display text-3xl font-bold text-white/30">
                          {(p.display_name || p.username || "P").charAt(0).toUpperCase()}
                        </span>
                      )}
                      <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-success ring-2 ring-navy" />
                    </div>
                    <div className="p-2 text-center">
                      <p className="truncate text-xs font-bold uppercase tracking-wide text-white">{p.display_name || p.username || "Player"}</p>
                      <p className="truncate text-[10px] text-slate-500">{p.country || "Nigeria"}</p>
                    </div>
                  </Link>
                ))}
                {filled > 5 && (
                  <Link href={tabHref("participants")} className="card flex flex-col items-center justify-center gap-1 bg-navy/40 text-center transition hover:border-brand/40">
                    <span className="font-display text-2xl font-bold text-brand-light">+{filled - 5}</span>
                    <span className="text-[10px] uppercase tracking-wide text-slate-500">More</span>
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ---------- RIGHT SIDEBAR ---------- */}
        <div className="space-y-6 lg:sticky lg:top-6 lg:self-start">
          {/* registration card */}
          <div className="card space-y-4 p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">Registration Deadline</p>
                <p className="text-sm font-semibold text-white">{fmtDate(regDeadline, true)}</p>
              </div>
              <Icon name="calendar" size={16} className="text-brand-light" />
            </div>
            <div className="flex items-center justify-between border-t border-white/5 pt-4">
              <div>
                <p className="text-xs text-slate-500">Tournament Starts</p>
                <p className="text-sm font-semibold text-white">{fmtDate(t.starts_at)}</p>
              </div>
              <Icon name="calendar" size={16} className="text-brand-light" />
            </div>
            <div className="border-t border-white/5 pt-4">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-500">Players Registered</p>
                <Icon name="users" size={16} className="text-brand-light" />
              </div>
              <p className="mt-1 text-sm font-semibold text-white">{filled} / {maxSlots}</p>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-gradient-to-r from-brand to-brand-light" style={{ width: `${fillPct}%` }} />
              </div>
            </div>
            <div className="space-y-2.5 pt-1">
              {joinCta}
              <button className="btn-secondary w-full justify-center">Share Tournament</button>
            </div>
          </div>

          {/* prize pool */}
          <div className="card overflow-hidden">
            <div className="border-b border-white/10 bg-gradient-to-r from-[#F5B301]/15 to-transparent p-5">
              <h2 className="flex items-center gap-2 font-display text-sm font-semibold uppercase tracking-[0.12em] text-white">
                <Icon name="trophy" size={15} className="text-[#F5B301]" /> Prize Pool
              </h2>
              <p className="mt-2 font-display text-3xl font-bold text-[#F5B301]">
                {pool ? formatNaira(pool) : t.prize_description || "Trophy & Glory"}
              </p>
            </div>
            {prizeSplit.length > 0 && (
              <div className="p-5">
                {prizeSplit.map((p, i) => (
                  <div key={p.place} className="flex items-center justify-between border-b border-white/5 py-2 text-sm last:border-b-0">
                    <span className="flex items-center gap-2 text-slate-300">
                      <Icon name="medal" size={14} className={["text-[#F5B301]", "text-slate-300", "text-[#CD7F32]"][i]} /> {p.place}
                    </span>
                    <span className="font-bold text-white">{p.amount}</span>
                  </div>
                ))}
                <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-400">
                  <Icon name="check" size={13} className="text-success" /> eCertificates for Top 3
                </p>
              </div>
            )}
          </div>

          {/* organized by */}
          <Panel icon="shield" title="Organized By">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand/15 font-display font-bold text-brand-light">G2X</span>
              <div>
                <p className="flex items-center gap-1.5 text-sm font-semibold text-white">
                  G2X Gaming <Icon name="verified" size={14} className="text-brand-light" />
                </p>
                <p className="text-xs text-slate-500">Official G2X Organizer</p>
              </div>
            </div>
          </Panel>
        </div>
      </section>
    </div>
  );
}
