"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Icon } from "@/components/Icon";
import { EmojiPicker } from "@/components/EmojiPicker";
import { sendMessage, markRead, blockUser, unblockUser, editMessage, deleteMessage } from "@/app/messages/actions";
import type { ThreadMessage } from "@/lib/messages";

/* eslint-disable @typescript-eslint/no-explicit-any */

const ONLINE_MS = 2 * 60 * 1000;

function timeLabel(iso: string) {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "" : d.toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit", hour12: true });
}

export function MessageThread({
  otherId, otherName, otherAvatar, currentUserId, conversationId: initialConvId,
  initial, canSend, blockedByThem, iBlockedThem: initialIBlocked, otherLastSeen,
}: {
  otherId: string; otherName: string; otherAvatar: string | null; currentUserId: string;
  conversationId: string | null; initial: ThreadMessage[]; canSend: boolean;
  blockedByThem: boolean; iBlockedThem: boolean; otherLastSeen: string | null;
}) {
  const [messages, setMessages] = useState<ThreadMessage[]>(initial);
  const [convId, setConvId] = useState<string | null>(initialConvId);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [iBlocked, setIBlocked] = useState(initialIBlocked);
  const [replyTo, setReplyTo] = useState<ThreadMessage | null>(null);
  const [editing, setEditing] = useState<ThreadMessage | null>(null);
  const [lastSeen, setLastSeen] = useState<string | null>(otherLastSeen);
  const [theirTyping, setTheirTyping] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const typingChan = useRef<any>(null);
  const typingTimer = useRef<any>(null);

  const online = lastSeen ? Date.now() - new Date(lastSeen).getTime() < ONLINE_MS : false;
  const byId: Record<string, ThreadMessage> = {};
  messages.forEach((m) => { byId[m.id] = m; });

  async function refetch(cid: string | null) {
    if (!cid) return;
    const supabase = createClient();
    const [{ data: msgs }, { data: prof }] = await Promise.all([
      supabase.from("messages").select("id, sender_id, content, created_at, reply_to, edited_at, deleted_at").eq("conversation_id", cid).order("created_at", { ascending: true }),
      supabase.from("profiles").select("last_seen_at").eq("id", otherId).maybeSingle(),
    ]);
    setMessages(((msgs as any[]) ?? []).map((m) => ({
      id: m.id, sender_id: m.sender_id, content: m.content, created_at: m.created_at,
      mine: m.sender_id === currentUserId, reply_to: m.reply_to ?? null, edited: !!m.edited_at, deleted: !!m.deleted_at,
    })));
    if ((prof as any)?.last_seen_at) setLastSeen((prof as any).last_seen_at);
  }

  // Poll messages + presence; mark read.
  useEffect(() => {
    if (!convId) return;
    markRead(convId);
    const t = setInterval(() => { refetch(convId); markRead(convId); }, 5000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [convId]);

  // Realtime typing indicator (broadcast, no DB).
  useEffect(() => {
    if (!convId) return;
    const supabase = createClient();
    const chan = supabase.channel(`chat:${convId}`, { config: { broadcast: { self: false } } });
    chan.on("broadcast", { event: "typing" }, (payload: any) => {
      if (payload?.payload?.user && payload.payload.user !== currentUserId) {
        setTheirTyping(true);
        clearTimeout(typingTimer.current);
        typingTimer.current = setTimeout(() => setTheirTyping(false), 3000);
      }
    });
    chan.subscribe();
    typingChan.current = chan;
    return () => { supabase.removeChannel(chan); typingChan.current = null; };
  }, [convId, currentUserId]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages.length, theirTyping]);

  function onType(v: string) {
    setText(v.slice(0, 2000));
    if (typingChan.current) typingChan.current.send({ type: "broadcast", event: "typing", payload: { user: currentUserId } });
  }

  async function onSend() {
    const body = text.trim();
    if (!body) return;
    setBusy(true); setErr(null);
    if (editing) {
      const res = await editMessage(editing.id, body);
      setBusy(false);
      if (res.error) { setErr(res.error); return; }
      setEditing(null); setText("");
      refetch(convId);
      return;
    }
    const res = await sendMessage(otherId, body, replyTo?.id ?? null);
    setBusy(false);
    if (res.error) { setErr(res.error); return; }
    setText(""); setReplyTo(null);
    if (res.conversationId) { setConvId(res.conversationId); refetch(res.conversationId); }
  }

  async function onDelete(m: ThreadMessage) {
    if (!confirm("Delete this message?")) return;
    await deleteMessage(m.id);
    refetch(convId);
  }
  function startEdit(m: ThreadMessage) { setEditing(m); setReplyTo(null); setText(m.content); }

  async function onBlockToggle() {
    if (iBlocked) { await unblockUser(otherId); setIBlocked(false); }
    else { if (!confirm(`Block ${otherName}? They won't be able to message you.`)) return; await blockUser(otherId); setIBlocked(true); }
  }

  return (
    <div className="flex h-[75vh] flex-col overflow-hidden rounded-2xl border border-white/10 bg-navy">
      {/* header */}
      <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
        <Link href="/messages" className="text-slate-400 hover:text-white lg:hidden"><Icon name="arrow-right" size={18} className="rotate-180" /></Link>
        <Link href={`/players/${otherId}`} className="flex min-w-0 items-center gap-2.5">
          <span className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand/20 text-xs font-bold text-brand-light">
            {otherAvatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={otherAvatar} alt="" className="h-full w-full object-cover" />
            ) : otherName.charAt(0).toUpperCase()}
            {online && <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-navy bg-success" />}
          </span>
          <span className="min-w-0">
            <span className="block truncate font-semibold text-white">{otherName}</span>
            <span className="block text-[11px] text-slate-400">{theirTyping ? "typing…" : online ? "Active now" : "Offline"}</span>
          </span>
        </Link>
        <button onClick={onBlockToggle} className="ml-auto text-xs font-semibold text-slate-400 hover:text-danger">{iBlocked ? "Unblock" : "Block"}</button>
      </div>

      {/* messages */}
      <div className="flex-1 space-y-1.5 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">No messages yet. Say hello.</p>
        ) : (
          messages.map((m) => {
            const replied = m.reply_to ? byId[m.reply_to] : null;
            return (
              <div key={m.id} className={`group flex items-end gap-2 ${m.mine ? "justify-end" : "justify-start"}`}>
                {!m.mine && (
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand/20 text-[10px] font-bold text-brand-light">
                    {otherAvatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={otherAvatar} alt="" className="h-full w-full object-cover" />
                    ) : otherName.charAt(0).toUpperCase()}
                  </span>
                )}
                {/* actions for own messages */}
                {m.mine && !m.deleted && (
                  <div className="flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
                    <button onClick={() => setReplyTo(m)} className="text-slate-500 hover:text-brand-light" aria-label="Reply"><Icon name="arrow-right" size={13} className="rotate-180" /></button>
                    <button onClick={() => startEdit(m)} className="text-slate-500 hover:text-brand-light" aria-label="Edit"><Icon name="gear" size={13} /></button>
                    <button onClick={() => onDelete(m)} className="text-slate-500 hover:text-danger" aria-label="Delete"><Icon name="trash" size={13} /></button>
                  </div>
                )}
                <div className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-sm ${m.mine ? "bg-brand text-white" : "bg-white/[0.06] text-slate-100"}`}>
                  {replied && (
                    <div className={`mb-1 rounded-lg border-l-2 px-2 py-1 text-[11px] ${m.mine ? "border-white/50 bg-white/10 text-white/80" : "border-brand/60 bg-white/5 text-slate-300"}`}>
                      {replied.deleted ? "deleted message" : (replied.content.length > 80 ? replied.content.slice(0, 80) + "…" : replied.content)}
                    </div>
                  )}
                  {m.deleted ? (
                    <span className="italic opacity-70">This message was deleted</span>
                  ) : (
                    <span className="whitespace-pre-wrap">{m.content}</span>
                  )}
                  <span className={`ml-2 align-bottom text-[10px] ${m.mine ? "text-white/60" : "text-slate-500"}`}>
                    {timeLabel(m.created_at)}{m.edited && !m.deleted ? " · edited" : ""}
                  </span>
                </div>
                {/* reply action for their messages */}
                {!m.mine && !m.deleted && (
                  <button onClick={() => setReplyTo(m)} className="text-slate-500 opacity-0 transition hover:text-brand-light group-hover:opacity-100" aria-label="Reply"><Icon name="arrow-right" size={13} className="rotate-180" /></button>
                )}
              </div>
            );
          })
        )}
        {theirTyping && <p className="pl-9 text-xs italic text-slate-500">{otherName} is typing…</p>}
        <div ref={endRef} />
      </div>

      {/* composer */}
      <div className="border-t border-white/10 p-3">
        {err && <p className="mb-2 text-xs text-danger">{err}</p>}
        {(replyTo || editing) && (
          <div className="mb-2 flex items-center gap-2 rounded-lg border-l-2 border-brand bg-white/[0.03] px-2.5 py-1.5 text-xs text-slate-300">
            <span className="min-w-0 flex-1 truncate">{editing ? "Editing message" : `Replying: ${replyTo!.content.slice(0, 60)}`}</span>
            <button onClick={() => { setReplyTo(null); setEditing(null); setText(""); }} className="text-slate-500 hover:text-white"><Icon name="close" size={14} /></button>
          </div>
        )}
        {iBlocked ? (
          <p className="text-center text-sm text-slate-500">You blocked this player. Unblock to message.</p>
        ) : blockedByThem ? (
          <p className="text-center text-sm text-slate-500">You can&apos;t message this player.</p>
        ) : !canSend ? (
          <p className="text-center text-sm text-slate-500">
            Follow <Link href={`/players/${otherId}`} className="font-semibold text-brand-light hover:underline">{otherName}</Link> to send a message.
          </p>
        ) : (
          <div className="flex items-center gap-1">
            <input
              value={text}
              onChange={(e) => onType(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") onSend(); }}
              placeholder={editing ? "Edit your message…" : "Type a message…"}
              className="w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-brand"
            />
            <EmojiPicker onPick={(e) => setText((t) => (t + e).slice(0, 2000))} />
            <button onClick={onSend} disabled={busy} className="btn-primary shrink-0">{busy ? "…" : editing ? "Save" : "Send"}</button>
          </div>
        )}
      </div>
    </div>
  );
}
