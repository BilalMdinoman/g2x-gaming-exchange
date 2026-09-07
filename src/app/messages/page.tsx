import Link from "next/link";
import { getConversations, getFriends } from "@/lib/messages";
import { Icon } from "@/components/Icon";

export const dynamic = "force-dynamic";
export const metadata = { title: "Messages · G2X" };

function timeAgo(iso: string | null) {
  if (!iso) return "";
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return new Date(iso).toLocaleDateString("en-NG", { day: "numeric", month: "short" });
}

export default async function MessagesPage() {
  const [conversations, friends] = await Promise.all([getConversations(), getFriends()]);

  return (
    <div className="min-h-[70vh] bg-surface">
      <div className="border-b border-white/10 bg-navy">
        <div className="container-content py-6">
          <h1 className="font-display text-2xl font-bold text-white">Messages</h1>
          <p className="mt-1 text-sm text-slate-400">Private conversations with players you follow.</p>
        </div>
      </div>

      <div className="container-content max-w-2xl py-6">
        {/* Friends (mutual follows) — active now row */}
        {friends.length > 0 && (
          <div className="mb-6">
            <h2 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
              <Icon name="users" size={14} className="text-brand-light" /> Friends
            </h2>
            <div className="flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {friends.map((f) => {
                const name = f.display_name || f.username || "Player";
                return (
                  <Link key={f.id} href={`/messages/${f.id}`} className="flex w-16 shrink-0 flex-col items-center gap-1 text-center">
                    <span className="relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-full bg-brand/20 text-sm font-bold text-brand-light ring-2 ring-white/10">
                      {f.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={f.avatar_url} alt="" className="h-full w-full object-cover" />
                      ) : name.charAt(0).toUpperCase()}
                      {f.online && <span className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-surface bg-success" />}
                    </span>
                    <span className="w-full truncate text-[11px] text-slate-300">{name}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
        {conversations.length > 0 && <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Recent chats</h2>}
        {conversations.length === 0 ? (
          <div className="card flex flex-col items-center justify-center py-16 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand/15 text-brand-light"><Icon name="chat" size={28} /></span>
            <h2 className="mt-4 text-lg font-semibold text-white">No messages yet</h2>
            <p className="mt-1 max-w-md text-sm text-slate-400">Follow a player and open their profile to start a conversation.</p>
            <Link href="/players" className="btn-secondary mt-5">Browse players</Link>
          </div>
        ) : (
          <div className="divide-y divide-white/5 overflow-hidden rounded-2xl border border-white/10 bg-navy">
            {conversations.map((c) => {
              const name = c.other.display_name || c.other.username || "Player";
              return (
                <Link key={c.conversationId} href={`/messages/${c.other.id}`} className="flex items-center gap-3 px-4 py-3 transition hover:bg-white/[0.03]">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand/20 text-sm font-bold text-brand-light">
                    {c.other.avatar_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={c.other.avatar_url} alt="" className="h-full w-full object-cover" />
                    ) : name.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate font-semibold text-white">{name}</p>
                      <span className="shrink-0 text-[11px] text-slate-500">{timeAgo(c.lastAt)}</span>
                    </div>
                    <p className={`truncate text-sm ${c.unread > 0 ? "font-semibold text-white" : "text-slate-400"}`}>{c.lastMessage ?? "Say hi"}</p>
                  </div>
                  {c.unread > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">{c.unread}</span>}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
