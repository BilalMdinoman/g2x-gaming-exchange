"use server";

import { createClient } from "@/lib/supabase/server";
import { askGemini, type ChatTurn } from "@/lib/gemini";

export type SupportMessage = {
  id: string;
  sender: "user" | "bot" | "admin" | "system";
  body: string | null;
  attachment_url: string | null;
  attachment_type: string | null;
  created_at: string;
};

export type ChatState = {
  chatId: string;
  status: "bot" | "waiting_human" | "live" | "closed";
  messages: SupportMessage[];
  error?: string;
};

const GREETING =
  "Hi! I'm Aria, the G2X assistant. Ask me anything about buying, selling, payments, payouts or disputes, or tap “Talk to a human” to reach an admin.";

// Get the user's current open chat, or start a new one with a greeting.
export async function getOrStartChat(): Promise<ChatState | { error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Please log in to use support." };

  // Reuse the most recent chat that isn't closed.
  const { data: existing } = await supabase
    .from("support_chats")
    .select("id, status")
    .eq("user_id", user.id)
    .neq("status", "closed")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let chatId = existing?.id as string | undefined;
  let status = (existing?.status as ChatState["status"]) ?? "bot";

  if (!chatId) {
    const { data: created, error } = await supabase
      .from("support_chats")
      .insert({ user_id: user.id, status: "bot" })
      .select("id, status")
      .single();
    if (error || !created) return { error: "Could not start a chat. Please try again." };
    chatId = created.id;
    status = "bot";
    await supabase
      .from("support_messages")
      .insert({ chat_id: chatId, sender: "bot", body: GREETING });
  }

  if (!chatId) return { error: "Could not start a chat. Please try again." };

  const { data: messages } = await supabase
    .from("support_messages")
    .select("id, sender, body, attachment_url, attachment_type, created_at")
    .eq("chat_id", chatId)
    .order("created_at", { ascending: true });

  return { chatId, status, messages: (messages ?? []) as SupportMessage[] };
}

// User sends a message. If still chatting with the bot, generate an AI reply.
export async function sendSupportMessage(
  chatId: string,
  body: string,
  attachmentUrl?: string | null,
  attachmentType?: string | null
): Promise<{ error?: string; ok?: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Please log in." };
  if (!body.trim() && !attachmentUrl) return { error: "Type a message first." };

  const { data: chat } = await supabase
    .from("support_chats")
    .select("id, user_id, status")
    .eq("id", chatId)
    .maybeSingle();
  if (!chat || chat.user_id !== user.id) return { error: "Chat not found." };

  const { error: insErr } = await supabase.from("support_messages").insert({
    chat_id: chatId,
    sender: "user",
    body: body.trim() || null,
    attachment_url: attachmentUrl ?? null,
    attachment_type: attachmentType ?? null,
  });
  if (insErr) return { error: "Could not send. Please try again." };
  await supabase.from("support_chats").update({ updated_at: new Date().toISOString() }).eq("id", chatId);

  // Only the bot auto-replies, and only to text (not while a human is handling it).
  if (chat.status === "bot" && body.trim()) {
    const { data: history } = await supabase
      .from("support_messages")
      .select("sender, body")
      .eq("chat_id", chatId)
      .order("created_at", { ascending: true })
      .limit(20);

    const turns: ChatTurn[] = (history ?? [])
      .filter((m) => (m.sender === "user" || m.sender === "bot") && m.body)
      .map((m) => ({ role: m.sender === "user" ? "user" : "model", text: m.body as string }));

    const reply = await askGemini(turns);
    await supabase.from("support_messages").insert({ chat_id: chatId, sender: "bot", body: reply });
  }

  return { ok: true };
}

// A suspended user asks for their account to be reviewed. Reuses the support
// chat: opens (or reuses) a conversation, seeds guidance on what to send, and
// routes it straight to a human so an admin is notified.
export async function requestAccountReview(): Promise<{ error?: string; ok?: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Please log in." };

  // Reuse an open chat, else create one.
  const { data: existing } = await supabase
    .from("support_chats")
    .select("id")
    .eq("user_id", user.id)
    .neq("status", "closed")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let chatId = existing?.id as string | undefined;
  if (!chatId) {
    const { data: created, error } = await supabase
      .from("support_chats")
      .insert({ user_id: user.id, status: "bot" })
      .select("id")
      .single();
    if (error || !created) return { error: "Could not start the review. Please try again." };
    chatId = created.id;
  }

  await supabase.from("support_messages").insert({
    chat_id: chatId,
    sender: "system",
    body:
      "Account review request. Please explain what happened in your own words, and attach any evidence such as screenshots using the photo button. A G2X admin will review your case and reply here.",
  });

  const { error: upErr } = await supabase
    .from("support_chats")
    .update({ status: "waiting_human", updated_at: new Date().toISOString() })
    .eq("id", chatId)
    .eq("user_id", user.id);
  if (upErr) return { error: "Could not send your request. Please try again." };

  return { ok: true };
}

// User asks for a human, flips status and notifies admins (via DB trigger).
export async function requestHuman(chatId: string): Promise<{ error?: string; ok?: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Please log in." };

  const { error } = await supabase
    .from("support_chats")
    .update({ status: "waiting_human", updated_at: new Date().toISOString() })
    .eq("id", chatId)
    .eq("user_id", user.id);
  if (error) return { error: "Could not connect you. Please try again." };

  await supabase.from("support_messages").insert({
    chat_id: chatId,
    sender: "system",
    body: "You asked to talk to a human. An admin will join this chat shortly.",
  });
  return { ok: true };
}

// End the conversation.
export async function endSupportChat(chatId: string): Promise<{ error?: string; ok?: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Please log in." };

  await supabase.from("support_messages").insert({
    chat_id: chatId,
    sender: "system",
    body: "Chat ended. Thanks for using G2X support!",
  });
  const { error } = await supabase
    .from("support_chats")
    .update({ status: "closed", updated_at: new Date().toISOString() })
    .eq("id", chatId)
    .eq("user_id", user.id);
  if (error) return { error: "Could not end the chat." };
  return { ok: true };
}
