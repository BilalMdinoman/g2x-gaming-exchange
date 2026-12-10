"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon, type IconName } from "./Icon";
import { PhotoUpload } from "./PhotoUpload";
import type { HubFixture, HubResult, HubStanding } from "@/lib/demoHub";
import type { HubData } from "@/lib/hubData";
import { submitMatchResult, type SubmitResultState } from "@/app/arena/[id]/actions";
import { useLiveNotifications } from "@/lib/useLiveNotifications";

type View = "overview" | "fixtures" | "standings" | "results" | "scorers" | "players" | "chat" | "announcements" | "rules";

const NAV: { key: View; label: string; icon: IconName }[] = [
  { key: "overview", label: "Home", icon: "home" },
  { key: "fixtures", label: "Fixtures", icon: "calendar" },
  { key: "standings", label: "Standings", icon: "chart" },
  { key: "results", label: "Results", icon: "list" },
  { key: "players", label: "Players", icon: "users" },
  { key: "chat", label: "Chat", icon: "chat" },
  { key: "announcements", label: "Announcements", icon: "bell" },
  { key: "rules", label: "Rules", icon: "scale" },
];

const BOTTOM: { key: View | "more"; label: string; icon: IconName }[] = [
  { key: "overview", label: "Home", icon: "home" },
  { key: "fixtures", label: "Fixtures", icon: "calendar" },
  { key: "standings", label: "Standings", icon: "chart" },
  { key: "chat", label: "Chat", icon: "chat" },
  { key: "more", label: "More", icon: "menu" },
];

const VIEW_TITLE: Record<View, string> = {
  overview: "Home",
  fixtures: "Fixtures",
  standings: "Standings",
  results: "Results",
  scorers: "Rankings",
  players: "Players",
  chat: "Tournament Chat",
  announcements: "Announcements",
  rules: "Tournament Rules",
};

/* ---------- small shared pieces ---------- */
function Avatar({
  name,
  size = 40,
  ring = false,
  playerId,
  imageUrl,
}: {
  name: string;
  size?: number;
  ring?: boolean;
  tint?: string;
  playerId?: string;
  imageUrl?: string | null;
}) {
  const chip = (
    <span
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand/20 font-bold text-brand-light ${ring ? "ring-2 ring-brand/60" : "ring-1 ring-white/10"}`}
      style={{ height: size, width: size, fontSize: size / 2.5 }}
    >
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt="" className="h-full w-full object-cover" />
      ) : (
        (name || "?").charAt(0).toUpperCase()
      )}
    </span>
  );
  if (playerId) {
    return (
      <Link
        href={`/players/${playerId}`}
        className="shrink-0 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        onClick={(e) => e.stopPropagation()}
      >
        {chip}
      </Link>
    );
  }
  return chip;
}

function Panel({ icon, title, action, children, className = "" }: { icon?: IconName; title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div className={`card p-5 ${className}`}>
      {title && (
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-sm font-semibold uppercase tracking-[0.1em] text-white">
            {icon && <Icon name={icon} size={15} className="text-brand-light" />} {title}
          </h2>
          {action}
        </div>
      )}
      {children}
    </div>
  );
}

function FixtureRow({ f, onOpen }: { f: HubFixture; onOpen?: () => void }) {
  const clickable = !!(f.mine && onOpen);
  return (
    <div
      onClick={clickable ? onOpen : undefined}
      className={`flex items-center gap-2 rounded-xl border p-3 transition ${
        f.mine ? "border-brand/40 bg-brand/10" : "border-white/5 bg-navy/40"
      } ${clickable ? "cursor-pointer hover:border-brand/70" : ""}`}
    >
      {/* home */}
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <Avatar name={f.home} size={38} ring={f.mine} playerId={f.homePlayerId} imageUrl={f.homeAvatarUrl} />
        <div className="min-w-0">
          <p className={`truncate text-[13px] font-semibold ${f.mine ? "text-brand-light" : "text-white"}`}>{f.home}</p>
          <p className="truncate text-[11px] text-slate-500">{f.homeClub}</p>
        </div>
      </div>
      {/* score / time — fixed width keeps every row aligned */}
      <div className="w-16 shrink-0 text-center">
        {f.status === "completed" ? (
          <p className="font-display text-lg font-bold leading-none text-white">{f.homeScore} - {f.awayScore}</p>
        ) : (
          <p className="font-display text-base font-bold leading-none text-slate-500">–:–</p>
        )}
        <p className={`mt-1 text-[10px] font-semibold ${f.status === "completed" ? "text-success" : "text-brand-light"}`}>
          {f.status === "completed" ? "Completed" : f.time}
        </p>
      </div>
      {/* away */}
      <div className="flex min-w-0 flex-1 items-center justify-end gap-2 text-right">
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold text-white">{f.away}</p>
          <p className="truncate text-[11px] text-slate-500">{f.awayClub}</p>
        </div>
        <Avatar name={f.away} size={38} playerId={f.awayPlayerId} imageUrl={f.awayAvatarUrl} />
      </div>
    </div>
  );
}

function StandingsTable({ rows = [], compact = false }: { rows?: HubStanding[]; compact?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-[11px] uppercase tracking-wide text-slate-500">
            <th className="px-2 py-2 text-left font-semibold">#</th>
            <th className="px-2 py-2 text-left font-semibold">Player</th>
            <th className="px-2 py-2 text-center font-semibold">P</th>
            <th className="px-2 py-2 text-center font-semibold">W</th>
            <th className="px-2 py-2 text-center font-semibold">D</th>
            <th className="px-2 py-2 text-center font-semibold">L</th>
            {!compact && <th className="hidden px-2 py-2 text-center font-semibold md:table-cell">GF</th>}
            {!compact && <th className="hidden px-2 py-2 text-center font-semibold md:table-cell">GA</th>}
            <th className="px-2 py-2 text-center font-semibold">GD</th>
            <th className="px-2 py-2 text-center font-semibold">Pts</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.pos} className={`border-t border-white/5 ${s.mine ? "bg-brand/10" : ""}`}>
              <td className="px-2 py-2.5 text-slate-400">{s.pos}</td>
              <td className="px-2 py-2.5">
                <span className="flex items-center gap-2">
                  <Avatar name={s.player} size={24} tint={s.mine ? "brand" : "slate"} playerId={s.playerId} imageUrl={s.avatarUrl} />
                  <span className={`font-semibold ${s.mine ? "text-brand-light" : "text-white"}`}>{s.player}</span>
                </span>
              </td>
              <td className="px-2 py-2.5 text-center text-slate-300">{s.p}</td>
              <td className="px-2 py-2.5 text-center text-slate-300">{s.w}</td>
              <td className="px-2 py-2.5 text-center text-slate-300">{s.d}</td>
              <td className="px-2 py-2.5 text-center text-slate-300">{s.l}</td>
              {!compact && <td className="hidden px-2 py-2.5 text-center text-slate-300 md:table-cell">{s.gf}</td>}
              {!compact && <td className="hidden px-2 py-2.5 text-center text-slate-300 md:table-cell">{s.ga}</td>}
              <td className="px-2 py-2.5 text-center text-slate-300">{s.gd > 0 ? `+${s.gd}` : s.gd}</td>
              <td className="px-2 py-2.5 text-center font-bold text-white">{s.pts}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ResultCard({ r }: { r: HubResult }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-white/5 bg-navy/40 p-3">
      <div className="flex flex-1 items-center gap-2.5">
        <Avatar name={r.home} size={28} playerId={r.homePlayerId} imageUrl={r.homeAvatarUrl} />
        <p className={`truncate text-sm font-semibold ${r.mine ? "text-brand-light" : "text-white"}`}>{r.home}</p>
      </div>
      <div className="shrink-0 text-center">
        {r.upcoming ? (
          <p className="font-display text-sm font-bold text-slate-500">— : —</p>
        ) : (
          <p className="font-display text-lg font-bold text-white">{r.homeScore} - {r.awayScore}</p>
        )}
        <p className="text-[10px] text-slate-500">{r.date}</p>
      </div>
      <div className="flex flex-1 items-center justify-end gap-2.5">
        <p className="truncate text-right text-sm font-semibold text-white">{r.away}</p>
        <Avatar name={r.away} size={28} tint="slate" playerId={r.awayPlayerId} imageUrl={r.awayAvatarUrl} />
      </div>
    </div>
  );
}

/* ================= MAIN ================= */
export function TournamentHub({
  slug = "g2x-kano-cup",
  data,
  userId = null,
  unreadCount = 0,
}: {
  slug?: string;
  data: HubData;
  userId?: string | null;
  unreadCount?: number;
}) {
  const { count: unread } = useLiveNotifications(userId, unreadCount);
  const notifyBadge = unread > 9 ? "9+" : String(unread);
  // Real per-tournament data mapped into the shapes the views already use.
  const HUB = data;
  const { groups: GROUPS, bracket: BRACKET, champion: CHAMPION, fullSchedule: FULL_SCHEDULE, matchdays: MATCHDAYS } = data;

  const router = useRouter();
  const [view, setView] = useState<View>("overview");
  const [menuOpen, setMenuOpen] = useState(false);
  const [claimPopup, setClaimPopup] = useState(false);
  // Winner-only prize popup — shows on Home until the prize is claimed.
  const isWinner = data.isWinner;
  useEffect(() => {
    if (view !== "overview" || !isWinner) return;
    try {
      if (localStorage.getItem(`g2x-claimed-${slug}`)) return;
    } catch { /* ignore */ }
    const timer = setTimeout(() => setClaimPopup(true), 700);
    return () => clearTimeout(timer);
  }, [view, isWinner, slug]);
  const [matchOpen, setMatchOpen] = useState(false);
  const [matchday, setMatchday] = useState(MATCHDAYS[0] ?? "Matchday 1");
  const [standTab, setStandTab] = useState(0);
  const [resultTab, setResultTab] = useState(0);
  const [fullFixtures, setFullFixtures] = useState(false);
  const t = HUB.tournament;
  const isGroupKO = t.formatType === "group_knockout" && GROUPS.length > 0;
  // Standings sub-tabs depend on the tournament format.
  const standTabs = isGroupKO ? [...GROUPS.map((g) => g.name), "Knockout"] : ["League Table"];

  function go(v: View) {
    setView(v);
    setMatchOpen(false);
    setMenuOpen(false);
    setFullFixtures(false);
    if (typeof window !== "undefined") window.scrollTo({ top: 0 });
  }

  /* ---------- reusable panels ---------- */
  const nextMatch = HUB.nextMatch ? (
    <Panel className="border-brand/30 bg-gradient-to-br from-brand/10 to-transparent" title="Next Match" icon="swords" action={<span className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-slate-300">{HUB.nextMatch.matchday}</span>}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col items-center gap-2 text-center">
          <Avatar name={HUB.nextMatch.home.name} size={48} playerId={HUB.nextMatch.home.playerId} imageUrl={HUB.nextMatch.home.avatarUrl} />
          <div>
            <p className="text-sm font-bold text-white">{HUB.nextMatch.home.name}</p>
            <p className="text-[11px] text-slate-500">{HUB.nextMatch.home.club}</p>
          </div>
        </div>
        <div className="text-center">
          <p className="font-display text-lg font-bold text-brand-light">VS</p>
          <p className="mt-1 text-xs text-slate-400">{HUB.nextMatch.when}</p>
          <p className="text-xs font-semibold text-white">{HUB.nextMatch.time}</p>
        </div>
        <div className="flex flex-col items-center gap-2 text-center">
          <Avatar name={HUB.nextMatch.away.name} size={48} tint="slate" playerId={HUB.nextMatch.away.playerId} imageUrl={HUB.nextMatch.away.avatarUrl} />
          <div>
            <p className="text-sm font-bold text-white">{HUB.nextMatch.away.name}</p>
            <p className="text-[11px] text-slate-500">{HUB.nextMatch.away.club}</p>
          </div>
        </div>
      </div>
      <button onClick={() => setMatchOpen(true)} className="btn-primary mt-4 w-full justify-center">View Match</button>
    </Panel>
  ) : (
    <Panel title="Next Match" icon="swords">
      <p className="py-6 text-center text-sm text-slate-400">No upcoming match scheduled yet.</p>
    </Panel>
  );

  const myStats = (
    <div className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-white/10 bg-white/5 sm:grid-cols-6">
      {[
        { l: "Matches", v: HUB.myStats.matches },
        { l: "Wins", v: HUB.myStats.wins },
        { l: "Draws", v: HUB.myStats.draws },
        { l: "Losses", v: HUB.myStats.losses },
        { l: "Points", v: HUB.myStats.points },
        { l: "Position", v: HUB.myStats.position },
      ].map((s) => (
        <div key={s.l} className="bg-navy px-2 py-2.5 text-center">
          <p className="font-display text-lg font-bold text-white">{s.v}</p>
          <p className="text-[10px] text-slate-500">{s.l}</p>
        </div>
      ))}
    </div>
  );

  const announcements = (
    <Panel title="Announcements" icon="bell" action={<button onClick={() => go("announcements")} className="text-xs font-semibold text-brand-light hover:text-white">View All</button>}>
      <div className="space-y-3">
        {HUB.announcements.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">No announcements yet.</p>
        ) : (
          HUB.announcements.map((a, i) => (
            <div key={i} className="rounded-xl border border-white/5 bg-navy/40 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-white"><Icon name="warning" size={13} className="text-[#F5B301]" /> {a.title}</p>
                <span className="shrink-0 text-[11px] text-slate-500">{a.time}</span>
              </div>
              <p className="mt-1 text-xs text-slate-400">{a.body}</p>
            </div>
          ))
        )}
      </div>
    </Panel>
  );

  const tournamentOverview = (
    <Panel title="Tournament Overview" icon="trophy">
      {[
        { icon: "gamepad" as IconName, l: "Game", v: t.game },
        { icon: "chart" as IconName, l: "Format", v: t.format },
        { icon: "users" as IconName, l: "Players", v: String(t.players) },
        { icon: "coin" as IconName, l: "Entry Fee", v: t.entryFee },
        { icon: "medal" as IconName, l: "Prize Pool", v: t.prizePool },
        { icon: "shield" as IconName, l: "Status", v: t.statusLabel },
        { icon: "verified" as IconName, l: "Organizer", v: t.organizer },
      ].map((r) => (
        <div key={r.l} className="flex items-center justify-between border-b border-white/5 py-2.5 text-sm last:border-b-0">
          <span className="flex items-center gap-2 text-slate-400"><Icon name={r.icon} size={14} className="text-slate-500" /> {r.l}</span>
          <span className={`font-semibold ${r.l === "Status" ? "text-success" : "text-white"}`}>{r.v}</span>
        </div>
      ))}
    </Panel>
  );

  const quickActions = (
    <Panel title="Quick Actions" icon="spark">
      <div className="space-y-2">
        <button onClick={() => setMatchOpen(true)} className="flex w-full items-center gap-2 rounded-lg border border-white/10 bg-navy/40 px-3 py-2.5 text-sm font-semibold text-white transition hover:border-brand/40">
          <Icon name="check" size={15} className="text-brand-light" /> Submit Match Result
        </button>
        <button className="flex w-full items-center gap-2 rounded-lg border border-white/10 bg-navy/40 px-3 py-2.5 text-sm font-semibold text-white transition hover:border-brand/40">
          <Icon name="warning" size={15} className="text-[#F5B301]" /> Report an Issue
        </button>
        <button onClick={() => go("chat")} className="flex w-full items-center gap-2 rounded-lg border border-white/10 bg-navy/40 px-3 py-2.5 text-sm font-semibold text-white transition hover:border-brand/40">
          <Icon name="chat" size={15} className="text-brand-light" /> Contact Admin
        </button>
      </div>
    </Panel>
  );

  const chatPanel = (full = false) => (
    <Panel title="Tournament Chat" icon="chat" action={!full ? <button onClick={() => go("chat")} className="text-xs font-semibold text-brand-light hover:text-white">View Chat</button> : undefined}>
      <div className={`space-y-3 ${full ? "min-h-[50vh]" : ""}`}>
        {HUB.chat.length === 0 && <p className="py-6 text-center text-xs text-slate-500">No messages yet. Say hi 👋</p>}
        {HUB.chat.map((c, i) => (
          <div key={i} className="flex items-start gap-2.5">
            <Avatar name={c.user} size={30} tint={c.admin ? "brand" : "slate"} />
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-white">
                {c.user}
                {c.admin && <span className="rounded bg-brand/20 px-1.5 text-[9px] font-bold uppercase text-brand-light">Admin</span>}
                <span className="text-[10px] font-normal text-slate-500">{c.time}</span>
              </p>
              <p className="text-sm text-slate-300">{c.text}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 flex items-center gap-2 rounded-lg border border-white/10 bg-navy/60 px-3 py-2">
        <input placeholder="Type a message…" className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none" />
        <button className="text-brand-light hover:text-white"><Icon name="arrow-right" size={16} /></button>
      </div>
    </Panel>
  );

  /* ---------- hero ---------- */
  const hero = (
    <div>
      {/* landscape tournament banner */}
      <div className="relative aspect-[16/8] overflow-hidden rounded-2xl border border-white/10 sm:aspect-[32/9]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/g2x-hero.png" alt={t.name} className="absolute inset-0 h-full w-full object-cover" />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-navy via-navy/45 to-navy/10" />
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-center">
          <p className="font-display text-2xl font-bold tracking-tight text-white drop-shadow sm:text-4xl">
            G2<span className="text-brand-light">X</span> KANO CUP
          </p>
          <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-slate-200 sm:text-sm">{t.game}</p>
        </div>
      </div>
      {/* live + name row */}
      <div className="mt-3 flex items-center gap-3">
        <span className="inline-flex items-center gap-1.5 rounded-md bg-danger px-2 py-1 text-[11px] font-bold uppercase text-white">
          <span className="h-1.5 w-1.5 rounded-full bg-white" /> Live
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-white">{t.name}</p>
          <p className="truncate text-xs text-slate-400">{t.subtitle}</p>
        </div>
        <div className="ml-auto hidden text-right text-xs text-slate-400 sm:block">
          <p className="inline-flex items-center gap-1"><Icon name="pin" size={12} /> {t.location}</p>
          <p className="inline-flex items-center gap-1"><Icon name="calendar" size={12} /> {t.dates}</p>
        </div>
      </div>
    </div>
  );

  /* ---------- views ---------- */
  function OverviewView() {
    return (
      <div className="space-y-5">
        {hero}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="min-w-0 space-y-5 lg:col-span-2">
            {nextMatch}
            {myStats}
            <div className="hidden lg:block">
              <Panel title="Fixtures" icon="calendar" action={<button onClick={() => go("fixtures")} className="text-xs font-semibold text-brand-light hover:text-white">View Full Fixtures</button>}>
                <div className="space-y-2">{HUB.fixtures.map((f, i) => <FixtureRow key={i} f={f} onOpen={() => setMatchOpen(true)} />)}</div>
              </Panel>
            </div>
            <div className="hidden lg:block">
              <Panel title="Standings" icon="chart" action={<button onClick={() => go("standings")} className="text-xs font-semibold text-brand-light hover:text-white">View Full Table</button>}>
                <StandingsTable rows={HUB.standings.slice(0, 6)} compact />
              </Panel>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Panel title="Recent Results" icon="list" action={<button onClick={() => go("results")} className="text-xs font-semibold text-brand-light hover:text-white">View All</button>}>
                <div className="space-y-2">
                  {HUB.results.length === 0 ? <p className="py-4 text-center text-xs text-slate-500">No results yet.</p> : HUB.results.slice(0, 2).map((r, i) => <ResultCard key={i} r={r} />)}
                </div>
              </Panel>
              <Panel title="Top Scorers" icon="star" action={<button onClick={() => go("scorers")} className="text-xs font-semibold text-brand-light hover:text-white">View All</button>}>
                <div className="space-y-2">
                  {HUB.topScorers.length === 0 && <p className="py-4 text-center text-xs text-slate-500">Scorer stats coming soon.</p>}
                  {HUB.topScorers.map((s) => (
                    <div key={s.pos} className={`flex items-center gap-3 rounded-lg border border-white/5 p-2.5 ${s.mine ? "bg-brand/10" : "bg-navy/40"}`}>
                      <span className="font-display text-sm font-bold text-brand-light">{s.pos}</span>
                      <Avatar name={s.player} size={28} tint={s.mine ? "brand" : "slate"} />
                      <span className={`flex-1 text-sm font-semibold ${s.mine ? "text-brand-light" : "text-white"}`}>{s.player}</span>
                      <span className="text-xs font-semibold text-slate-400">{s.goals} Goals</span>
                    </div>
                  ))}
                </div>
              </Panel>
            </div>
            {quickActions}
          </div>
          <div className="min-w-0 space-y-5">
            {tournamentOverview}
            {announcements}
            <div className="hidden lg:block">{chatPanel()}</div>
            <div className="hidden lg:block">
              <Panel title="Tournament Rules" icon="scale" action={<button onClick={() => go("rules")} className="text-xs font-semibold text-brand-light hover:text-white">View All</button>}>
                <ul className="space-y-2">
                  {HUB.rules.slice(0, 3).map((r, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-slate-300"><Icon name="check" size={14} className="mt-0.5 shrink-0 text-success" /> {r}</li>
                  ))}
                </ul>
              </Panel>
            </div>
          </div>
        </div>
      </div>
    );
  }

  function FixturesView() {
    // Full schedule — every round from group stage to the final.
    if (fullFixtures) {
      return (
        <div className="space-y-5">
          <button onClick={() => setFullFixtures(false)} className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white">
            <Icon name="arrow-right" size={14} className="rotate-180" /> Back to matchday
          </button>
          <div className="text-center">
            <h2 className="font-display text-lg font-bold text-white">Full Fixtures</h2>
            <p className="text-xs text-slate-500">Every match from group stage to the final</p>
          </div>
          {FULL_SCHEDULE.map((rnd) => (
            <div key={rnd.round}>
              <div className="mb-2 flex items-center gap-2">
                <span className="h-px flex-1 bg-white/10" />
                <span className="font-display text-xs font-semibold uppercase tracking-[0.15em] text-brand-light">{rnd.round}</span>
                <span className="h-px flex-1 bg-white/10" />
              </div>
              <div className="space-y-2.5">
                {rnd.fixtures.map((f, i) => <FixtureRow key={i} f={f} onOpen={() => setMatchOpen(true)} />)}
              </div>
            </div>
          ))}
        </div>
      );
    }
    return (
      <div className="space-y-4">
        <div className="flex gap-2 overflow-x-auto [&::-webkit-scrollbar]:hidden">
          {MATCHDAYS.map((md) => (
            <button
              key={md}
              onClick={() => setMatchday(md)}
              className={`shrink-0 rounded-lg px-3.5 py-2 text-[13px] font-semibold transition ${
                matchday === md ? "bg-brand text-white" : "border border-white/10 bg-navy/40 text-slate-400"
              }`}
            >
              {md}
            </button>
          ))}
        </div>
        <div className="space-y-3">
          {HUB.fixtures.map((f, i) => <FixtureRow key={i} f={f} onOpen={() => setMatchOpen(true)} />)}
        </div>
        <button onClick={() => setFullFixtures(true)} className="btn-secondary w-full justify-center">View Full Fixtures</button>
      </div>
    );
  }

  function StandingsView() {
    const knockoutTab = isGroupKO && standTab === standTabs.length - 1;
    return (
      <div className="space-y-5">
        {/* format-based sub-tabs */}
        {standTabs.length > 1 && (
          <div className="flex gap-2 overflow-x-auto [&::-webkit-scrollbar]:hidden">
            {standTabs.map((g, i) => (
              <button
                key={g}
                onClick={() => setStandTab(i)}
                className={`shrink-0 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${standTab === i ? "bg-brand text-white" : "border border-white/10 bg-navy/40 text-slate-400 hover:text-white"}`}
              >
                {g}
              </button>
            ))}
          </div>
        )}

        {knockoutTab ? (
          <BracketView />
        ) : (
          <>
            <Panel title={isGroupKO ? GROUPS[standTab].name : "League Table"} icon="chart">
              <StandingsTable rows={isGroupKO ? GROUPS[standTab].rows : HUB.standings} />
            </Panel>
            <p className="flex items-center gap-2 rounded-xl border border-brand/20 bg-brand/5 p-3 text-sm text-slate-300">
              <Icon name="medal" size={15} className="text-[#F5B301]" /> Top 2 of each group advance to the knockout stage.
            </p>
          </>
        )}
      </div>
    );
  }

  function BracketView() {
    const gold = "#F5B301";
    const BoxTeam = ({ name, score, won }: { name: string; score: number | null; won: boolean }) => (
      <div className={`flex items-center gap-1.5 px-2 py-1.5 ${won ? "bg-brand/20" : ""}`}>
        <Avatar name={name} size={18} ring={won && name === CHAMPION} />
        <span className={`flex-1 truncate text-[11px] font-semibold ${won ? "text-brand-light" : "text-slate-300"}`}>{name}</span>
        <span className={`font-display text-xs font-bold ${won ? "text-brand-light" : "text-slate-500"}`}>{score}</span>
      </div>
    );
    const MatchBox = ({ m, goldBorder }: { m: (typeof BRACKET)[number]; goldBorder?: boolean }) => (
      <div className={`overflow-hidden rounded-lg border bg-navy/80 ${goldBorder ? "border-[#F5B301]/60" : "border-white/10"}`}>
        <BoxTeam name={m.home} score={m.homeScore} won={m.winner === m.home} />
        <div className="border-t border-white/5" />
        <BoxTeam name={m.away} score={m.awayScore} won={m.winner === m.away} />
      </div>
    );
    return (
      <div className="space-y-4">
        {/* champion banner */}
        <div className="relative overflow-hidden rounded-2xl border border-[#F5B301]/40 bg-gradient-to-br from-[#F5B301]/15 to-transparent p-5 text-center">
          <Icon name="trophy" size={30} className="mx-auto text-[#F5B301]" />
          <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">Champion</p>
          <div className="mt-2 flex items-center justify-center gap-2">
            <Avatar name={CHAMPION} size={34} ring />
            <p className="font-display text-lg font-bold text-white">{CHAMPION}</p>
          </div>
        </div>

        {/* bracket */}
        <div className="rounded-2xl border border-white/10 bg-navy/40 p-4">
          <p className="mb-5 text-center font-display text-sm font-semibold uppercase tracking-[0.14em] text-white">Knockout Bracket</p>
          <div className="flex items-stretch">
            {/* semi-finals */}
            <div className="flex w-[42%] flex-col justify-between gap-12">
              <div>
                <p className="mb-1 text-[9px] font-semibold uppercase tracking-wider text-slate-500">Semi-Final 1</p>
                <MatchBox m={BRACKET[0]} />
              </div>
              <div>
                <p className="mb-1 text-[9px] font-semibold uppercase tracking-wider text-slate-500">Semi-Final 2</p>
                <MatchBox m={BRACKET[1]} />
              </div>
            </div>
            {/* connector lines (gold) */}
            <div className="mt-4 flex w-[14%] flex-col">
              <div className="flex-1" style={{ borderBottom: `2px solid ${gold}`, borderRight: `2px solid ${gold}` }} />
              <div className="flex-1" style={{ borderTop: `2px solid ${gold}`, borderRight: `2px solid ${gold}` }} />
            </div>
            {/* final */}
            <div className="flex w-[44%] flex-col justify-center">
              <div className="h-[2px] w-full" style={{ background: gold }} />
              <div className="-mt-[1px] pl-1">
                <p className="mb-1 text-[9px] font-semibold uppercase tracking-wider text-[#F5B301]">Final</p>
                <MatchBox m={BRACKET[2]} goldBorder />
              </div>
            </div>
          </div>
          {BRACKET[1].note && <p className="mt-4 text-center text-[11px] text-slate-500">{BRACKET[1].note}</p>}
        </div>
      </div>
    );
  }

  function ResultsView() {
    const source = resultTab === 1 ? HUB.results.filter((r) => r.mine) : HUB.results;
    const groups = Array.from(new Set(source.map((r) => r.matchday)));
    return (
      <div className="space-y-5">
        <div className="flex gap-2">
          {["All Results", "My Results"].map((tab, i) => (
            <button
              key={tab}
              onClick={() => setResultTab(i)}
              className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition ${resultTab === i ? "bg-brand text-white" : "border border-white/10 bg-navy/40 text-slate-400 hover:text-white"}`}
            >
              {tab}
            </button>
          ))}
        </div>
        {resultTab === 1 && (
          <p className="text-xs text-slate-500">Showing only the matches you played.</p>
        )}
        {groups.map((g) => (
          <Panel key={g} title={g}>
            <div className="space-y-2">
              {source.filter((r) => r.matchday === g).map((r, i) => (
                <div key={i}>
                  <ResultCard r={r} />
                  <p className={`mt-1 pl-1 text-[11px] font-semibold ${r.upcoming ? "text-slate-500" : r.verified ? "text-success" : "text-slate-500"}`}>{r.upcoming ? "Upcoming" : r.verified ? "✓ Verified" : "Pending"}</p>
                </div>
              ))}
            </div>
          </Panel>
        ))}
      </div>
    );
  }

  function ScorersView() {
    const RankList = ({ title, icon, rows, unit }: { title: string; icon: IconName; rows: { pos: number; player: string; mine?: boolean; val: number }[]; unit: string }) => (
      <Panel title={title} icon={icon}>
        <div className="space-y-2">
          {rows.length === 0 && <p className="py-4 text-center text-xs text-slate-500">Player {unit.toLowerCase()} stats will appear here once recorded.</p>}
          {rows.map((s) => (
            <div key={s.pos} className={`flex items-center gap-3 rounded-lg border p-2.5 ${s.mine ? "border-brand/40 bg-brand/10" : "border-white/5 bg-navy/40"}`}>
              <span className={`w-5 text-center font-display text-sm font-bold ${s.pos === 1 ? "text-[#F5B301]" : "text-slate-400"}`}>{s.pos}</span>
              <Avatar name={s.player} size={30} ring={s.pos === 1} />
              <span className={`flex-1 truncate text-sm font-semibold ${s.mine ? "text-brand-light" : "text-white"}`}>{s.player}</span>
              <span className="font-display text-sm font-bold text-white">{s.val}</span>
              <span className="text-[11px] text-slate-500">{unit}</span>
            </div>
          ))}
        </div>
      </Panel>
    );
    return (
      <div className="space-y-5">
        <RankList title="Top Scorers" icon="star" unit="Goals" rows={HUB.topScorers.map((s) => ({ pos: s.pos, player: s.player, mine: s.mine, val: s.goals }))} />
        <RankList title="Top Assists" icon="spark" unit="Assists" rows={HUB.topAssists.map((s) => ({ pos: s.pos, player: s.player, mine: s.mine, val: s.assists }))} />
      </div>
    );
  }

  function PlayersView() {
    return (
      <Panel title={`Players (${HUB.players.length})`} icon="users">
        <div className="grid gap-3 sm:grid-cols-2">
          {HUB.players.map((p, i) => (
            <div key={i} className={`flex items-center gap-3 rounded-xl border p-3 ${p.mine ? "border-brand/40 bg-brand/10" : "border-white/10 bg-navy/40"}`}>
              <Avatar name={p.name} size={40} tint={p.mine ? "brand" : "slate"} playerId={p.playerId} imageUrl={p.avatarUrl} />
              <div>
                <p className={`text-sm font-semibold ${p.mine ? "text-brand-light" : "text-white"}`}>{p.name}</p>
                <p className="text-xs text-slate-500">{p.club}</p>
              </div>
            </div>
          ))}
        </div>
      </Panel>
    );
  }

  function RulesView() {
    return (
      <Panel title="Tournament Rules" icon="scale">
        <ul className="space-y-3">
          {HUB.rules.map((r, i) => (
            <li key={i} className="flex items-start gap-3 text-sm text-slate-300">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand/15 text-xs font-bold text-brand-light">{i + 1}</span>
              {r}
            </li>
          ))}
        </ul>
      </Panel>
    );
  }

  function AnnouncementsView() {
    return (
      <Panel title="Announcements" icon="bell">
        <div className="space-y-3">
          {HUB.announcements.map((a, i) => (
            <div key={i} className="rounded-xl border border-white/5 bg-navy/40 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-white"><Icon name="warning" size={14} className="text-[#F5B301]" /> {a.title}</p>
                <span className="shrink-0 text-[11px] text-slate-500">{a.time}</span>
              </div>
              <p className="mt-1.5 text-sm text-slate-400">{a.body}</p>
            </div>
          ))}
        </div>
      </Panel>
    );
  }

  /* ---------- match detail ---------- */
  function MatchDetail() {
    const nm = HUB.nextMatch;
    const [state, formAction, pending] = useActionState<SubmitResultState, FormData>(
      submitMatchResult,
      { ok: false }
    );

    // When the server confirms the submission, refresh so the hub re-reads the
    // match (now 'reported') from the database.
    useEffect(() => {
      if (state.ok) router.refresh();
    }, [state.ok]);

    const back = (
      <button onClick={() => setMatchOpen(false)} className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white">
        <Icon name="arrow-right" size={14} className="rotate-180" /> Back
      </button>
    );

    if (!nm) {
      return (
        <div className="mx-auto max-w-lg space-y-5">
          {back}
          <Panel><p className="py-6 text-center text-sm text-slate-400">No match to submit right now.</p></Panel>
        </div>
      );
    }

    // Already reported (by me or opponent) or just submitted → show status, not the form.
    const reported = nm.status === "reported" || state.ok;

    return (
      <div className="mx-auto max-w-lg space-y-5">
        {back}
        <Panel>
          <p className="text-center text-xs font-semibold uppercase tracking-wide text-slate-500">{t.name} · {nm.matchday}</p>
          <div className="mt-4 flex items-center justify-between">
            <div className="flex flex-col items-center gap-2 text-center">
              <Avatar name={nm.home.name} size={56} playerId={nm.home.playerId} imageUrl={nm.home.avatarUrl} />
              <div><p className="text-sm font-bold text-white">{nm.home.name}</p><p className="text-[11px] text-slate-500">{nm.home.club}</p></div>
            </div>
            <p className="font-display text-xl font-bold text-brand-light">VS</p>
            <div className="flex flex-col items-center gap-2 text-center">
              <Avatar name={nm.away.name} size={56} tint="slate" playerId={nm.away.playerId} imageUrl={nm.away.avatarUrl} />
              <div><p className="text-sm font-bold text-white">{nm.away.name}</p><p className="text-[11px] text-slate-500">{nm.away.club}</p></div>
            </div>
          </div>
          <p className="mt-4 text-center text-xs text-slate-400">{nm.when} · {nm.time}</p>
        </Panel>

        {reported ? (
          <Panel title="Result Submitted" icon="check">
            <div className="flex flex-col items-center gap-3 py-4 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-success/15 text-success"><Icon name="check" size={28} /></span>
              {nm.homeScore != null && nm.awayScore != null ? (
                <p className="text-sm font-semibold text-white">{nm.home.name} {nm.homeScore} – {nm.awayScore} {nm.away.name}</p>
              ) : (
                <p className="text-sm font-semibold text-white">Your result has been submitted.</p>
              )}
              <p className="text-xs text-slate-400">Waiting for an admin to confirm. Once verified it updates the standings.</p>
            </div>
          </Panel>
        ) : (
          <form action={formAction}>
            <Panel title="Submit Match Result" icon="check">
              <p className="mb-4 text-sm text-slate-400">Enter the final score and upload match evidence.</p>
              <input type="hidden" name="match_id" value={nm.matchId} />
              <input type="hidden" name="slug" value={slug} />
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">Your Score</label>
                  <input name={nm.isHome ? "home_score" : "away_score"} type="number" min={0} inputMode="numeric" required className="w-full rounded-lg border border-white/10 bg-navy/60 py-3 text-center font-display text-2xl font-bold text-white focus:border-brand focus:outline-none" />
                </div>
                <div>
                  <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">Opponent Score</label>
                  <input name={nm.isHome ? "away_score" : "home_score"} type="number" min={0} inputMode="numeric" required className="w-full rounded-lg border border-white/10 bg-navy/60 py-3 text-center font-display text-2xl font-bold text-white focus:border-brand focus:outline-none" />
                </div>
              </div>
              <label className="mt-4 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">Upload Evidence <span className="text-slate-500">(optional)</span></label>
              <div className="mt-1.5">
                <PhotoUpload name="evidence_url" label="Upload screenshot" aspect="aspect-[16/9]" />
              </div>
              {state.error && <p className="mt-3 text-sm text-[#f87171]">{state.error}</p>}
              <button type="submit" disabled={pending} className="btn-primary mt-4 w-full justify-center disabled:opacity-60">{pending ? "Submitting…" : "Submit Result"}</button>
              <p className="mt-3 text-center text-xs text-slate-500">Your result will be sent to an admin for confirmation.</p>
            </Panel>
          </form>
        )}
      </div>
    );
  }

  function renderView() {
    if (matchOpen) return <MatchDetail />;
    switch (view) {
      case "fixtures": return <FixturesView />;
      case "standings": return <StandingsView />;
      case "results": return <ResultsView />;
      case "scorers": return <ScorersView />;
      case "players": return <PlayersView />;
      case "chat": return chatPanel(true);
      case "announcements": return <AnnouncementsView />;
      case "rules": return <RulesView />;
      default: return <OverviewView />;
    }
  }

  /* ---------- sidebar (desktop) ---------- */
  const sidebar = (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col overflow-y-auto border-r border-white/10 bg-navy/60 p-4 lg:flex">
      <div className="mb-4 font-display text-lg font-bold tracking-tight text-white">G2<span className="text-brand-light">X</span></div>
      <div className="relative mb-4 overflow-hidden rounded-xl border border-white/10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/g2x-hero.png" alt="" className="h-20 w-full object-cover opacity-60" />
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-navy/40 text-center">
          <p className="font-display text-sm font-bold text-white">{t.name}</p>
          <p className="text-[10px] text-slate-300">{t.subtitle}</p>
        </div>
      </div>
      <nav className="flex-1 space-y-1">
        {NAV.map((n) => {
          const active = view === n.key && !matchOpen;
          return (
            <button key={n.key} onClick={() => go(n.key)} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${active ? "bg-brand text-white" : "text-slate-400 hover:bg-white/5 hover:text-white"}`}>
              <Icon name={n.icon} size={16} /> {n.label}
            </button>
          );
        })}
      </nav>
      <div className="mt-4 rounded-xl border border-white/10 bg-navy/60 p-3 text-center">
        <Avatar name={HUB.me.name} size={48} playerId={HUB.me.playerId} imageUrl={HUB.me.avatarUrl} />
        <p className="mt-2 flex items-center justify-center gap-1 text-sm font-bold text-white">{HUB.me.name} {HUB.me.verified && <Icon name="verified" size={13} className="text-brand-light" />}</p>
        <p className="text-xs text-slate-500">@{HUB.me.username}</p>
        <span className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-brand/15 px-2 py-0.5 text-[11px] font-semibold text-brand-light"><Icon name="shield" size={11} /> Tournament Player</span>
        <Link href={`/arena/${slug}`} className="mt-3 flex items-center justify-center gap-1.5 text-xs font-semibold text-danger hover:text-[#f87171]"><Icon name="logout" size={13} /> Leave Tournament</Link>
      </div>
    </aside>
  );

  return (
    <div className="min-h-screen bg-surface lg:pl-60">
      {sidebar}

      {/* mobile top bar */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-white/10 bg-navy/90 px-4 py-3 backdrop-blur lg:hidden">
        <span className="font-display text-lg font-bold text-white">G2<span className="text-brand-light">X</span></span>
        <span className="text-sm font-semibold text-white">{matchOpen ? "Match Detail" : VIEW_TITLE[view]}</span>
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/notifications"
            aria-label="Notifications"
            className="relative flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-300 transition hover:text-brand-light"
          >
            <Icon name="bell" size={18} />
            {unread > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white ring-2 ring-navy">
                {notifyBadge}
              </span>
            )}
          </Link>
          <Avatar name={HUB.me.name} size={28} playerId={HUB.me.playerId} imageUrl={HUB.me.avatarUrl} />
        </div>
      </header>

      <main className="container-content overflow-x-hidden py-5 pb-24 lg:pb-8">{renderView()}</main>

      {/* mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-around border-t border-white/10 bg-navy/95 px-2 py-2 backdrop-blur lg:hidden">
        {BOTTOM.map((b) => {
          const active = b.key === view && !matchOpen;
          return (
            <button
              key={b.key}
              onClick={() => (b.key === "more" ? setMenuOpen(true) : go(b.key as View))}
              className={`flex flex-1 flex-col items-center gap-0.5 py-1 text-[10px] font-semibold ${active ? "text-brand-light" : "text-slate-500"}`}
            >
              <Icon name={b.icon} size={20} /> {b.label}
            </button>
          );
        })}
      </nav>

      {/* mobile slide-out menu */}
      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMenuOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 flex-col border-r border-white/10 bg-navy p-4">
            <div className="mb-4 flex items-center justify-between">
              <span className="font-display text-lg font-bold text-white">G2<span className="text-brand-light">X</span></span>
              <button onClick={() => setMenuOpen(false)}><Icon name="close" size={20} className="text-slate-400" /></button>
            </div>
            <div className="mb-4 flex items-center gap-3 rounded-xl border border-white/10 bg-navy/60 p-3">
              <Avatar name={HUB.me.name} size={44} playerId={HUB.me.playerId} imageUrl={HUB.me.avatarUrl} />
              <div>
                <p className="flex items-center gap-1 text-sm font-bold text-white">{HUB.me.name} {HUB.me.verified && <Icon name="verified" size={12} className="text-brand-light" />}</p>
                <p className="text-xs text-slate-500">@{HUB.me.username}</p>
              </div>
            </div>
            <nav className="flex-1 space-y-1">
              {NAV.map((n) => (
                <button key={n.key} onClick={() => go(n.key)} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${view === n.key && !matchOpen ? "bg-brand text-white" : "text-slate-300 hover:bg-white/5 hover:text-white"}`}>
                  <Icon name={n.icon} size={16} /> {n.label}
                </button>
              ))}
            </nav>
            <Link href={`/arena/${slug}`} className="mt-3 flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-danger hover:bg-danger/10">
              <Icon name="logout" size={16} /> Leave Tournament
            </Link>
          </div>
        </div>
      )}

      {/* winner prize popup (Home, until claimed) */}
      {claimPopup && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-5" onClick={() => setClaimPopup(false)}>
          <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-[#F5B301]/40 bg-navy text-center" onClick={(e) => e.stopPropagation()}>
            <div className="relative bg-gradient-to-b from-[#F5B301]/20 to-transparent px-6 pt-7">
              <button onClick={() => setClaimPopup(false)} className="absolute right-3 top-3 text-slate-400 hover:text-white"><Icon name="close" size={18} /></button>
              <Icon name="trophy" size={48} className="mx-auto text-[#F5B301]" />
              <h2 className="mt-3 font-display text-2xl font-bold text-white">You Won! 🎉</h2>
              <p className="mt-1 text-sm text-slate-300">Congratulations, you&apos;re the champion of {HUB.tournament.name}.</p>
            </div>
            <div className="p-6">
              <div className="rounded-xl border border-white/10 bg-navy/60 p-3">
                <p className="text-[11px] uppercase tracking-wide text-slate-500">Your Prize · 1st Place</p>
                <p className="font-display text-2xl font-bold text-success">₦20,000</p>
              </div>
              <Link href={`/arena/${slug}/claim`} className="btn-primary mt-4 w-full justify-center gap-2">
                <Icon name="medal" size={16} /> Claim Your Prize
              </Link>
              <button onClick={() => setClaimPopup(false)} className="mt-2 w-full py-2 text-sm font-semibold text-slate-400 hover:text-white">Maybe later</button>
              <p className="mt-1 text-[11px] text-slate-600">You&apos;ll keep seeing this until you claim.</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
