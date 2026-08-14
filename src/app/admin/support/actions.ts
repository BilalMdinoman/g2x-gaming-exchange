"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

async function assertAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, ok: false as const };
  const { data } = await supabase.from("profiles").select("role, display_name").eq("id", user.id).maybeSingle();
  return { supabase, user, ok: data?.role === "admin", name: data?.display_name as string | null };
}

// Admin joins a chat and takes over from the bot.
export async function takeOverChat(chatId: string): Promise<{ error?: string; ok?: boolean }> {
  const { supabase, user, ok, name } = await assertAdmin();
  if (!ok || !user) return { error: "Admin only." };

  const { error } = await supabase
    .from("support_chats")
    .update({ status: "live", assigned_admin: user.id, updated_at: new Date().toISOString() })
    .eq("id", chatId);
  if (error) return { error: "Could not join the chat." };

  await supabase.from("support_messages").insert({
    chat_id: chatId,
    sender: "system",
    body: `${name ?? "A G2X admin"} joined the chat.`,
  });
  revalidatePath(`/admin/support/${chatId}`);
  revalidatePath("/admin/support");
  return { ok: true };
}

export async function adminSendMessage(
  chatId: string,
  body: string,
  attachmentUrl?: string | null
): Promise<{ error?: string; ok?: boolean }> {
  const { supabase, ok } = await assertAdmin();
  if (!ok) return { error: "Admin only." };
  if (!body.trim() && !attachmentUrl) return { error: "Type a message." };

  const { error } = await supabase.from("support_messages").insert({
    chat_id: chatId,
    sender: "admin",
    body: body.trim() || null,
    attachment_url: attachmentUrl ?? null,
    attachment_type: attachmentUrl ? "image" : null,
  });
  if (error) return { error: "Could not send." };
  await supabase.from("support_chats").update({ updated_at: new Date().toISOString() }).eq("id", chatId);
  return { ok: true };
}

export async function adminEndChat(chatId: string): Promise<{ error?: string; ok?: boolean }> {
  const { supabase, ok } = await assertAdmin();
  if (!ok) return { error: "Admin only." };
  await supabase.from("support_messages").insert({
    chat_id: chatId,
    sender: "system",
    body: "The admin ended this chat. Thanks for using G2X support!",
  });
  const { error } = await supabase
    .from("support_chats")
    .update({ status: "closed", updated_at: new Date().toISOString() })
    .eq("id", chatId);
  if (error) return { error: "Could not end the chat." };
  revalidatePath("/admin/support");
  return { ok: true };
}
