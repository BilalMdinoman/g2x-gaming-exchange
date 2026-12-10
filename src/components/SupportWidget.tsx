"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Icon } from "@/components/Icon";
import {
  getOrStartChat,
  sendSupportMessage,
  requestHuman,
  endSupportChat,
  type SupportMessage,
} from "@/app/support/chat-actions";

// Render a bot message with markdown-style [text](/path) links made clickable.
function renderBody(text: string) {
  const parts: React.ReactNode[] = [];
  const re = /\[([^\]]+)\]\((\/[^)]*)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    parts.push(
      <a key={i++} href={m[2]} className="text-brand-light underline">
        {m[1]}
      </a>
    );
    last = re.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

export function SupportWidget({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [chatId, setChatId] = useState<string | null>(null);
  const [status, setStatus] = useState<"bot" | "waiting_human" | "live" | "closed">("bot");
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [typing, setTyping] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const supabase = createClient();

  const scrollDown = () =>
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
    });

  const load = useCallback(async () => {
    const res = await getOrStartChat();
    if ("error" in res) return;
    setChatId(res.chatId);
    setStatus(res.status);
    setMessages(res.messages);
    scrollDown();
  }, []);

  // Open → load the chat.
  useEffect(() => {
    if (open && !chatId) load();
  }, [open, chatId, load]);

  // Poll for new messages / status while open (reliable across RLS).
  const refresh = useCallback(async () => {
    if (!chatId) return;
    const [{ data: msgs }, { data: chat }] = await Promise.all([
      supabase
        .from("support_messages")
        .select("id, sender, body, attachment_url, attachment_type, created_at")
        .eq("chat_id", chatId)
        .order("created_at", { ascending: true }),
      supabase.from("support_chats").select("status").eq("id", chatId).maybeSingle(),
    ]);
    if (msgs) {
      setMessages((prev) => (msgs.length !== prev.length ? (msgs as SupportMessage[]) : prev));
      if (msgs.length !== messages.length) scrollDown();
    }
    if (chat?.status) setStatus(chat.status as typeof status);
  }, [chatId, supabase, messages.length]);

  useEffect(() => {
    if (!open || !chatId) return;
    const iv = setInterval(refresh, 4000);
    return () => clearInterval(iv);
  }, [open, chatId, refresh]);

  async function send() {
    if (!chatId || (!input.trim() && !busy)) return;
    const text = input.trim();
    if (!text) return;
    setInput("");
    setBusy(true);
    // optimistic user bubble
    setMessages((m) => [
      ...m,
      { id: `tmp-${Date.now()}`, sender: "user", body: text, attachment_url: null, attachment_type: null, created_at: new Date().toISOString() },
    ]);
    scrollDown();
    if (status === "bot") setTyping(true);
    await sendSupportMessage(chatId, text);
    setTyping(false);
    setBusy(false);
    await refresh();
  }

  async function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !chatId) return;
    setBusy(true);
    const ext = file.name.split(".").pop() || "jpg";
    const path = `${userId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("support-media").upload(path, file);
    if (!error) {
      const { data } = supabase.storage.from("support-media").getPublicUrl(path);
      await sendSupportMessage(chatId, "", data.publicUrl, "image");
      await refresh();
    }
    setBusy(false);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function onHuman() {
    if (!chatId) return;
    setBusy(true);
    await requestHuman(chatId);
    setBusy(false);
    await refresh();
  }

  async function onEnd() {
    if (!chatId) return;
    setBusy(true);
    await endSupportChat(chatId);
    setBusy(false);
    setChatId(null);
    setMessages([]);
    setStatus("bot");
    setOpen(false);
  }

  const statusLabel =
    status === "waiting_human"
      ? "Connecting you to an admin…"
      : status === "live"
      ? "You're chatting with a G2X admin"
      : status === "closed"
      ? "Chat ended"
      : "Aria · AI assistant";

  return (
    <>
      {/* Launcher bubble — sit above mobile bottom nav; unchanged on sm+ */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open support chat"
          className="fixed right-5 z-[90] flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-b from-brand to-[#1741B6] text-white shadow-card ring-1 ring-white/15 transition hover:scale-105 bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] sm:bottom-5"
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 1 2-2h14a2 2 0 1 2 2z" />
          </svg>
        </button>
      )}

      {/* Chat panel */}
      {open && (
        <div className="fixed bottom-0 right-0 z-[95] flex h-[85vh] w-full flex-col overflow-hidden border border-white/10 bg-card shadow-card sm:bottom-5 sm:right-5 sm:h-[560px] sm:w-[380px] sm:rounded-2xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 bg-navy px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand/20 text-brand-light">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 1 2-2h14a2 2 0 1 2 2z" />
                </svg>
              </span>
              <div>
                <p className="text-sm font-semibold text-white">G2X Support</p>
                <p className="text-[11px] text-white/50">{statusLabel}</p>
              </div>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Minimize" className="text-white/50 hover:text-white">
              <Icon name="close" size={20} />
            </button>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-surface p-4">
            {messages.map((m) => {
              if (m.sender === "system") {
                return (
                  <p key={m.id} className="mx-auto max-w-[90%] text-center text-[11px] text-slate-500">
                    {m.body}
                  </p>
                );
              }
              const mine = m.sender === "user";
              return (
                <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm ${
                      mine
                        ? "bg-brand text-white"
                        : "bg-card text-slate-200 ring-1 ring-white/10"
                    }`}
                  >
                    {!mine && (
                      <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand-light">
                        {m.sender === "bot" ? "Aria" : "G2X Admin"}
                      </p>
                    )}
                    {m.attachment_url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={m.attachment_url} alt="" className="mb-1 max-h-40 rounded-lg" />
                    )}
                    {m.body && <p className="whitespace-pre-wrap break-words">{renderBody(m.body)}</p>}
                  </div>
                </div>
              );
            })}
            {typing && (
              <div className="flex justify-start">
                <div className="rounded-2xl bg-card px-3.5 py-2 text-sm text-slate-400 ring-1 ring-white/10">
                  Aria is typing…
                </div>
              </div>
            )}
          </div>

          {/* Actions row */}
          {status !== "closed" && (
            <div className="flex items-center gap-2 border-t border-white/10 bg-navy px-3 py-2">
              {status === "bot" && (
                <button
                  onClick={onHuman}
                  disabled={busy}
                  className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white/90 transition hover:bg-white/20"
                >
                  Talk to a human
                </button>
              )}
              <button
                onClick={onEnd}
                disabled={busy}
                className="ml-auto rounded-full px-3 py-1.5 text-xs font-medium text-white/60 transition hover:text-danger"
              >
                End chat
              </button>
            </div>
          )}

          {/* Composer */}
          {status !== "closed" && (
            <div className="flex items-center gap-2 border-t border-white/10 bg-card p-2.5">
              <input ref={fileRef} type="file" accept="image/*" onChange={onPhoto} className="hidden" />
              <button
                onClick={() => fileRef.current?.click()}
                disabled={busy}
                aria-label="Send photo"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white"
              >
                <Icon name="image" size={18} />
              </button>
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), send())}
                placeholder="Type your message…"
                className="min-w-0 flex-1 rounded-full border border-white/10 bg-surface px-4 py-2 text-sm text-white outline-none focus:border-brand"
              />
              <button
                onClick={send}
                disabled={busy || !input.trim()}
                aria-label="Send"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand text-white transition hover:bg-brand-light disabled:opacity-40"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z" />
                </svg>
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
