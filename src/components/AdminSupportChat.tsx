"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Icon } from "@/components/Icon";
import type { SupportMessage } from "@/app/support/chat-actions";
import { takeOverChat, adminSendMessage, adminEndChat } from "@/app/admin/support/actions";

export function AdminSupportChat({
  chatId,
  adminId,
  initialStatus,
  initialMessages,
}: {
  chatId: string;
  adminId: string;
  initialStatus: string;
  initialMessages: SupportMessage[];
}) {
  const router = useRouter();
  const supabase = createClient();
  const [status, setStatus] = useState(initialStatus);
  const [messages, setMessages] = useState<SupportMessage[]>(initialMessages);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollDown = () =>
    requestAnimationFrame(() =>
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
    );
  useEffect(() => {
    scrollDown();
  }, [messages.length]);

  const refresh = useCallback(async () => {
    const [{ data: msgs }, { data: chat }] = await Promise.all([
      supabase
        .from("support_messages")
        .select("id, sender, body, attachment_url, attachment_type, created_at")
        .eq("chat_id", chatId)
        .order("created_at", { ascending: true }),
      supabase.from("support_chats").select("status").eq("id", chatId).maybeSingle(),
    ]);
    if (msgs) setMessages((p) => (msgs.length !== p.length ? (msgs as SupportMessage[]) : p));
    if (chat?.status) setStatus(chat.status);
  }, [chatId, supabase]);

  useEffect(() => {
    const iv = setInterval(refresh, 4000);
    return () => clearInterval(iv);
  }, [refresh]);

  async function onTakeOver() {
    setBusy(true);
    await takeOverChat(chatId);
    setBusy(false);
    await refresh();
    router.refresh();
  }

  async function send() {
    const text = input.trim();
    if (!text) return;
    setInput("");
    setBusy(true);
    await adminSendMessage(chatId, text);
    setBusy(false);
    await refresh();
  }

  async function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    const ext = file.name.split(".").pop() || "jpg";
    const path = `${adminId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("support-media").upload(path, file);
    if (!error) {
      const { data } = supabase.storage.from("support-media").getPublicUrl(path);
      await adminSendMessage(chatId, "", data.publicUrl);
      await refresh();
    }
    setBusy(false);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function onEnd() {
    setBusy(true);
    await adminEndChat(chatId);
    setBusy(false);
    router.push("/admin/support");
  }

  const closed = status === "closed";

  return (
    <div className="flex h-[70vh] flex-col overflow-hidden rounded-2xl border border-white/10 bg-card">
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
          // From the admin's view, admin messages are "mine" (right).
          const mine = m.sender === "admin";
          const label = m.sender === "bot" ? "Aria" : m.sender === "user" ? "Customer" : "You";
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm ${
                  mine ? "bg-brand text-white" : "bg-card text-slate-200 ring-1 ring-white/10"
                }`}
              >
                <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand-light">
                  {label}
                </p>
                {m.attachment_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.attachment_url} alt="" className="mb-1 max-h-48 rounded-lg" />
                )}
                {m.body && <p className="whitespace-pre-wrap break-words">{m.body}</p>}
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer */}
      {closed ? (
        <div className="border-t border-white/10 bg-navy p-3 text-center text-sm text-slate-500">
          This chat is closed.
        </div>
      ) : status !== "live" ? (
        <div className="border-t border-white/10 bg-navy p-3">
          <button onClick={onTakeOver} disabled={busy} className="btn-primary w-full py-2.5">
            {busy ? "Joining…" : "Take over this chat"}
          </button>
          <p className="mt-2 text-center text-xs text-slate-500">
            Aria is handling it until you join. Taking over pauses the bot.
          </p>
        </div>
      ) : (
        <>
          <div className="flex items-center border-t border-white/10 bg-navy px-3 py-1.5">
            <button
              onClick={onEnd}
              disabled={busy}
              className="ml-auto rounded-full px-3 py-1.5 text-xs font-medium text-white/60 transition hover:text-danger"
            >
              End chat
            </button>
          </div>
          <div className="flex items-center gap-2 border-t border-white/10 bg-card p-2.5">
            <input ref={fileRef} type="file" accept="image/*" onChange={onPhoto} className="hidden" />
            <button
              onClick={() => fileRef.current?.click()}
              disabled={busy}
              aria-label="Send photo"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/60 hover:bg-white/10 hover:text-white"
            >
              <Icon name="image" size={18} />
            </button>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), send())}
              placeholder="Reply to the customer…"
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
        </>
      )}
    </div>
  );
}
