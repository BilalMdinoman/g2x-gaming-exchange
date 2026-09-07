"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Icon } from "@/components/Icon";

/* eslint-disable @typescript-eslint/no-explicit-any */

type Msg = {
  id: string;
  user_id: string;
  body: string;
  created_at: string;
  author?: { display_name: string | null; avatar_url: string | null } | null;
};

function timeAgo(iso: string): string {
  const s = Math.floor((Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return new Date(iso).toLocaleDateString("en-NG", { day: "numeric", month: "short" });
}

// Community + tournament chat (spec §13). Polls every 4s (the proven pattern
// for this project) and posts directly via the browser client — Supabase RLS
// enforces who may read/write each room.
export function ChatRoom({
  scope,
  tournamentId,
  currentUserId,
  canPost,
  notice,
  height = "h-[520px]",
}: {
  scope: "global" | "tournament";
  tournamentId?: string;
  currentUserId: string | null;
  canPost: boolean;
  notice?: React.ReactNode;
  height?: string;
}) {
  const supabase = createClient();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  async function load() {
    let q = supabase
      .from("chat_messages")
      .select("id, user_id, body, created_at, author:profiles!chat_messages_user_id_fkey(display_name, avatar_url)")
      .eq("scope", scope)
      .order("created_at", { ascending: true })
      .limit(100);
    if (scope === "tournament" && tournamentId) q = q.eq("tournament_id", tournamentId);
    const { data } = await q;
    if (data) setMessages(data as any);
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, tournamentId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || !currentUserId) return;
    setSending(true);
    const payload: any = { scope, user_id: currentUserId, body };
    if (scope === "tournament") payload.tournament_id = tournamentId;
    const { error } = await supabase.from("chat_messages").insert(payload);
    if (!error) {
      setText("");
      await load();
    }
    setSending(false);
  }

  return (
    <div className={`card flex ${height} flex-col overflow-hidden p-0`}>
      <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand/15 text-brand-light">
          <Icon name="chat" size={16} />
        </span>
        <div>
          <p className="text-sm font-semibold text-white">
            {scope === "global" ? "Community chat" : "Tournament chat"}
          </p>
          <p className="text-[11px] text-slate-500">{messages.length} message{messages.length === 1 ? "" : "s"}</p>
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand/15 text-brand-light">
              <Icon name="chat" size={18} />
            </span>
            <p className="mt-2 text-sm text-slate-400">No messages yet. Say hello 👋</p>
          </div>
        ) : (
          messages.map((m) => {
            const mine = m.user_id === currentUserId;
            const name = m.author?.display_name ?? "G2X Player";
            return (
              <div key={m.id} className={`flex items-end gap-2 ${mine ? "flex-row-reverse" : ""}`}>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-b from-brand to-[#1741B6] text-[11px] font-bold text-white">
                  {m.author?.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.author.avatar_url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    name.charAt(0)
                  )}
                </span>
                <div className={`max-w-[75%] ${mine ? "text-right" : ""}`}>
                  <p className="text-[11px] text-slate-500">
                    {mine ? "You" : name} · {timeAgo(m.created_at)}
                  </p>
                  <div
                    className={`mt-0.5 inline-block rounded-2xl px-3 py-2 text-sm ${
                      mine ? "bg-brand text-white" : "border border-white/10 bg-navy/60 text-slate-100"
                    }`}
                  >
                    {m.body}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      <div className="border-t border-white/10 p-3">
        {canPost && currentUserId ? (
          <form onSubmit={send} className="flex gap-2">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Type a message…"
              maxLength={500}
              className="w-full rounded-xl border border-slate-200 bg-surface px-4 py-2.5 text-sm outline-none focus:border-brand"
            />
            <button type="submit" disabled={sending || !text.trim()} className="btn-primary px-4">
              <Icon name="arrow-right" size={16} />
            </button>
          </form>
        ) : (
          <div className="rounded-xl border border-white/10 bg-navy/40 px-4 py-3 text-center text-sm text-slate-400">
            {notice ?? (
              <>
                <Link href="/login" className="font-semibold text-brand-light hover:text-white">
                  Sign in
                </Link>{" "}
                to join the conversation.
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
