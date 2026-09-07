import Link from "next/link";
import { notFound } from "next/navigation";
import { getPlayerProfileView, type ProfileTier, type MatchResultKind } from "@/lib/players";
import { getFollowInfo, getFeed } from "@/lib/social";
import { createClient } from "@/lib/supabase/server";
import { Icon, type IconName } from "@/components/Icon";
import { CopyButton } from "@/components/CopyButton";
import { FollowButton } from "@/components/FollowButton";
import { MessageButton } from "@/components/MessageButton";
import { PostCard } from "@/components/PostCard";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await getPlayerProfileView(id);
  const name = p?.name ?? "G2X Player";
  return {
    title: `${name} — G2X Player`,
    description: `${name}'s G2X gaming profile: tournaments, results and rankings.`,
  };
}

const TIER_COLOR: Record<ProfileTier, string> = {
  gold: "text-[#F5B301]",
  silver: "text-slate-300",
  bronze: "text-[#CD7F32]",
  none: "text-slate-500",
};

const RESULT_BADGE: Record<MatchResultKind, string> = {
  Win: "bg-success text-white",
  Draw: "border border-pending/50 text-pending",
  Loss: "border border-danger/50 text-danger",
};

// ---- inline brand social icons (not in the Icon set) ----
function Social({ kind, href }: { kind: "x" | "facebook" | "instagram" | "youtube" | "tiktok"; href: string }) {
  const paths: Record<string, React.ReactNode> = {
    x: <path d="M18.9 1.2h3.5l-7.6 8.7L23.7 22h-7l-5.5-7.2L4.9 22H1.4l8.1-9.3L.7 1.2h7.2l5 6.6 5.9-6.6Zm-1.2 18.7h1.9L6.4 3.2H4.3l13.4 16.7Z" />,
    facebook: <path d="M13.5 21.9v-8.2h2.7l.4-3.2h-3.1V8.4c0-.9.3-1.6 1.6-1.6h1.7V4c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.4H7.3v3.2h2.5v8.1h3.7Z" />,
    instagram: <path d="M12 2.2c3.2 0 3.6 0 4.9.1 1.2.1 1.8.3 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1 .4 2.2.1 1.3.1 1.7.1 4.9s0 3.6-.1 4.9c-.1 1.2-.3 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1 .4-2.2.4-1.3.1-1.7.1-4.9.1s-3.6 0-4.9-.1c-1.2-.1-1.8-.3-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.4-1-.4-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.9c.1-1.2.3-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1-.4 2.2-.4 1.3-.1 1.7-.1 4.9-.1Zm0 3.2A6.6 6.6 0 1 0 18.6 12 6.6 6.6 0 0 0 12 5.4Zm0 10.9A4.3 4.3 0 1 1 16.3 12 4.3 4.3 0 0 1 12 16.3Zm6.9-11.2a1.5 1.5 0 1 1-1.5-1.5 1.5 1.5 0 0 1 1.5 1.5Z" />,
    youtube: <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6Z" />,
    tiktok: <path d="M16.6 5.8a4.8 4.8 0 0 1-1-.1v7.9a5.9 5.9 0 1 1-5.9-5.9c.2 0 .4 0 .6.1v2.9a3 3 0 1 0 2 2.8V.5h2.8a4.8 4.8 0 0 0 4.7 4.5v3a7.7 7.7 0 0 1-3.2-.7Z" />,
  };
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 transition hover:border-brand/50 hover:text-brand-light">
      <svg viewBox="0 0 24 24" width={16} height={16} fill="currentColor" aria-hidden>{paths[kind]}</svg>
    </a>
  );
}

function CardHead({ icon, title, action }: { icon: IconName; title: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
      <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.14em] text-white">
        <Icon name={icon} size={16} className="text-brand-light" /> {title}
      </h2>
      {action}
    </div>
  );
}

function StatCell({ icon, value, label }: { icon: IconName; value: string | number; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1 px-3 py-4 text-center">
      <Icon name={icon} size={20} className="text-brand-light" />
      <span className="font-display text-2xl font-bold text-white sm:text-3xl">{value}</span>
      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500 sm:text-[11px]">{label}</span>
    </div>
  );
}

function Avatar({ url, name, size }: { url: string | null; name: string; size: number }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={name} className="h-full w-full object-cover" style={{ width: size, height: size }} />;
  }
  return (
    <span className="flex h-full w-full items-center justify-center bg-brand/20 font-bold text-brand-light" style={{ width: size, height: size }}>
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

function EmptyRow({ label }: { label: string }) {
  return <p className="px-5 py-6 text-center text-sm text-slate-500">{label}</p>;
}

export default async function PlayerProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await getPlayerProfileView(id);
  if (!p) notFound();

  const supabase = await createClient();
  const [{ data: { user } }, follow, posts] = await Promise.all([
    supabase.auth.getUser(),
    getFollowInfo(id),
    getFeed({ authorId: id, limit: 20 }),
  ]);
  const loggedIn = !!user;

  const current = p.history.find((h) => h.position === "In progress");
  const socialCount = Object.values(p.socials).filter(Boolean).length;
  const details: [string, string | null][] = [
    ["Real Name", p.name],
    ["Location", p.location !== "—" ? p.location : null],
    ["Games", p.games.length ? p.games.join(", ") : null],
    ["Game ID", p.gameIds.length ? p.gameIds.map((g) => `${g.game}: ${g.id}`).join(" · ") : null],
    ["Preferred Play Style", p.playStyle],
    ["Favourite Team", p.favouriteTeam],
  ];

  return (
    <div className="bg-surface min-h-screen">
      {/* ================= COVER ================= */}
      <section className="relative w-full overflow-hidden border-b border-white/10 bg-navy">
        {p.bannerUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.bannerUrl} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover object-center opacity-70" />
        ) : (
          <div aria-hidden className="absolute inset-0 bg-gradient-to-br from-brand/30 via-navy to-navy">
            <div className="absolute inset-0" style={{ background: "radial-gradient(circle at 72% 28%, rgba(59,130,246,0.28), transparent 58%)" }} />
            <span className="absolute right-6 top-1/2 hidden -translate-y-1/2 font-display text-[7rem] font-bold leading-none text-white/[0.04] sm:block">G2X</span>
          </div>
        )}
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-navy via-navy/60 to-navy/20" />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-navy/95 via-navy/30 to-transparent" />

        <div className="container-content relative flex min-h-[240px] items-end py-6 sm:min-h-[300px]">
          <div className="flex w-full flex-wrap items-end justify-between gap-4">
            <div className="flex items-center gap-4 sm:gap-5">
              <span className="shrink-0 overflow-hidden rounded-full ring-4 ring-brand/60 shadow-glow h-20 w-20 sm:h-28 sm:w-28">
                <Avatar url={p.avatarUrl} name={p.name} size={112} />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="heading-title text-3xl text-white sm:text-4xl">{p.name}</h1>
                  {p.verified && <Icon name="verified" size={22} className="text-brand-light" />}
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2">
                  <p className="text-sm text-slate-300">@{p.handle}</p>
                  <CopyButton value={p.id} label="Copy player ID" />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-300">
                  {p.online && (
                    <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-success" /> Online</span>
                  )}
                  {p.location !== "—" && (
                    <span className="inline-flex items-center gap-1.5"><Icon name="pin" size={13} className="text-slate-400" /> {p.location}</span>
                  )}
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/40 bg-brand/15 px-2.5 py-0.5 font-semibold uppercase tracking-wide text-brand-light">
                    <Icon name="gamepad" size={12} /> {p.roleTag}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-4 text-sm text-slate-300">
                  <span><span className="font-bold text-white">{follow.followers}</span> Followers</span>
                  <span><span className="font-bold text-white">{follow.following}</span> Following</span>
                </div>
              </div>
            </div>

            {/* Follow + Message (self sees neither) */}
            {!follow.isSelf && (
              <div className="flex items-center gap-2">
                <FollowButton targetId={p.id} initialFollowing={follow.isFollowing} loggedIn={loggedIn} className="px-4 py-1.5 text-sm" />
                <MessageButton targetId={p.id} canMessage={follow.isFollowing} loggedIn={loggedIn} />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ================= STATS BAR ================= */}
      <div className="container-content -mt-px py-6">
        <div className="grid grid-cols-3 divide-x divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-navy sm:grid-cols-6 sm:divide-y-0">
          <StatCell icon="gamepad" value={p.stats.tournaments} label="Tournaments" />
          <StatCell icon="swords" value={p.stats.matches} label="Matches" />
          <StatCell icon="check" value={p.stats.wins} label="Wins" />
          <StatCell icon="scale" value={p.stats.draws} label="Draws" />
          <StatCell icon="close" value={p.stats.losses} label="Losses" />
          <StatCell icon="chart" value={`${p.stats.winRate}%`} label="Win Rate" />
        </div>
      </div>

      {/* ================= MAIN GRID ================= */}
      <div className="container-content grid gap-6 pb-10 lg:grid-cols-3">
        {/* -------- LEFT COLUMN -------- */}
        <div className="space-y-6">
          {/* bio + joined */}
          <div className="card p-5">
            {p.bio ? (
              <p className="text-sm leading-relaxed text-slate-300">{p.bio}</p>
            ) : (
              <p className="text-sm italic text-slate-500">This player hasn&apos;t added a bio yet.</p>
            )}
            {p.joined && <p className="mt-3 text-xs text-slate-500">Joined G2X: {p.joined}</p>}
          </div>

          {/* achievements */}
          <div className="card">
            <CardHead icon="trophy" title="Achievements" />
            {p.achievements.length === 0 ? (
              <EmptyRow label="No achievements yet." />
            ) : (
              <div className="divide-y divide-white/5">
                {p.achievements.map((a, i) => (
                  <div key={i} className="flex items-center gap-3 px-5 py-3">
                    <Icon name="trophy" size={22} className={TIER_COLOR[a.tier]} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-white">{a.title}</p>
                      <p className="truncate text-xs text-slate-400">{a.sub}</p>
                    </div>
                    <span className="text-xs font-semibold text-slate-500">{a.year}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* player details */}
          <div className="card">
            <CardHead icon="users" title="Player Details" />
            <div className="px-5 py-3">
              {details.map(([k, val]) => (
                <div key={k} className="flex items-center justify-between gap-4 border-b border-white/5 py-2.5 text-sm last:border-b-0">
                  <span className="shrink-0 text-slate-500">{k}</span>
                  <span className={`truncate text-right font-semibold ${val ? "text-white" : "text-slate-600"}`}>{val ?? "Not set"}</span>
                </div>
              ))}
              {socialCount > 0 && (
                <div className="mt-4 flex items-center gap-2">
                  {p.socials.x && <Social kind="x" href={p.socials.x} />}
                  {p.socials.facebook && <Social kind="facebook" href={p.socials.facebook} />}
                  {p.socials.instagram && <Social kind="instagram" href={p.socials.instagram} />}
                  {p.socials.youtube && <Social kind="youtube" href={p.socials.youtube} />}
                  {p.socials.tiktok && <Social kind="tiktok" href={p.socials.tiktok} />}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* -------- RIGHT COLUMN -------- */}
        <div className="space-y-6 lg:col-span-2">
          {/* current tournament (only when the player is in an in-progress one) */}
          {current && (
            <div className="card">
              <CardHead icon="trophy" title="Current Tournament" />
              <div className="flex flex-col gap-2 p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-lg font-semibold tracking-wide text-white">{current.name}</h3>
                  <span className="badge-success">In progress</span>
                </div>
                <p className="text-xs text-slate-400">{current.game}</p>
                <Link href={`/arena/${current.tournament_id}`} className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-brand-light">
                  View Tournament <Icon name="arrow-right" size={14} />
                </Link>
              </div>
            </div>
          )}

          {/* recent matches */}
          <div className="card">
            <CardHead icon="calendar" title="Recent Matches" />
            {p.recentMatches.length === 0 ? (
              <EmptyRow label="No matches played yet." />
            ) : (
              <div className="divide-y divide-white/5">
                {p.recentMatches.map((m, i) => (
                  <div key={i} className="flex items-center gap-3 px-5 py-3">
                    <span className="w-24 shrink-0 text-xs text-slate-500">{m.date}</span>
                    <span className="h-8 w-8 shrink-0 overflow-hidden rounded-full ring-1 ring-white/10">
                      <Avatar url={m.opponentAvatar} name={m.opponent} size={32} />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm text-slate-300">vs <span className="font-semibold text-white">{m.opponent}</span></span>
                    <span className="font-display text-base font-bold tracking-wide text-white">{m.score}</span>
                    <span className={`ml-3 w-14 rounded-md px-2 py-1 text-center text-xs font-bold ${RESULT_BADGE[m.result]}`}>{m.result}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ================= TOURNAMENT HISTORY ================= */}
      <div className="container-content pb-14">
        <div className="card overflow-hidden">
          <CardHead icon="trophy" title="Tournament History" />
          {p.history.length === 0 ? (
            <EmptyRow label="No tournament history yet." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-[11px] uppercase tracking-wide text-slate-500">
                    <th className="px-5 py-3 text-left font-semibold">Tournament</th>
                    <th className="px-3 py-3 text-left font-semibold">Position</th>
                    <th className="px-3 py-3 text-center font-semibold">Matches</th>
                    <th className="px-3 py-3 text-center font-semibold">W</th>
                    <th className="px-3 py-3 text-center font-semibold">D</th>
                    <th className="px-3 py-3 text-center font-semibold">L</th>
                    <th className="px-3 py-3 text-center font-semibold">Win Rate</th>
                    <th className="px-5 py-3 text-center font-semibold">Year</th>
                  </tr>
                </thead>
                <tbody>
                  {p.history.map((h, i) => (
                    <tr key={i} className="border-b border-white/5 last:border-b-0 hover:bg-white/[0.02]">
                      <td className="px-5 py-3.5">
                        <Link href={`/arena/${h.tournament_id}`} className="flex items-center gap-2.5 font-semibold text-white hover:text-brand-light">
                          <Icon name={h.tier === "none" ? "medal" : "trophy"} size={18} className={TIER_COLOR[h.tier]} />
                          {h.name}
                        </Link>
                      </td>
                      <td className="px-3 py-3.5 text-slate-300">{h.position}</td>
                      <td className="px-3 py-3.5 text-center text-slate-300">{h.matches}</td>
                      <td className="px-3 py-3.5 text-center font-semibold text-[#4ade80]">{h.w}</td>
                      <td className="px-3 py-3.5 text-center text-slate-300">{h.d}</td>
                      <td className="px-3 py-3.5 text-center text-[#f87171]">{h.l}</td>
                      <td className="px-3 py-3.5 text-center font-semibold text-white">{h.winRate}%</td>
                      <td className="px-5 py-3.5 text-center text-slate-400">{h.year || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* ================= POSTS ================= */}
      <div className="container-content pb-14">
        <h2 className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-[0.14em] text-white">
          <Icon name="chat" size={16} className="text-brand-light" /> Posts
        </h2>
        {posts.length === 0 ? (
          <div className="card px-5 py-8 text-center text-sm text-slate-500">No posts yet.</div>
        ) : (
          <div className="space-y-4">
            {posts.map((post) => (
              <PostCard key={post.id} post={post} currentUserId={user?.id ?? null} isFollowingAuthor={follow.isFollowing} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
