"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function sendMessage(recipientId: string, content: string, replyTo: string | null = null): Promise<{ ok?: boolean; error?: string; conversationId?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Please log in." };
  const body = content.trim();
  if (!body) return { error: "Message is empty." };
  const { data, error } = await supabase.rpc("send_message", { p_recipient: recipientId, p_content: body, p_reply_to: replyTo });
  if (error) {
    if (/does not exist|schema cache|find the function/i.test(error.message)) return { error: "Run migration 0030 first." };
    return { error: error.message };
  }
  revalidatePath(`/messages/${recipientId}`);
  revalidatePath("/messages");
  return { ok: true, conversationId: data as string };
}

export async function markRead(conversationId: string): Promise<void> {
  const supabase = await createClient();
  await supabase.rpc("mark_conversation_read", { p_conv: conversationId });
}

export async function editMessage(messageId: string, content: string): Promise<{ ok?: boolean; error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("edit_message", { p_msg: messageId, p_content: content });
  if (error) return { error: error.message };
  return { ok: true };
}

export async function deleteMessage(messageId: string): Promise<{ ok?: boolean; error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_message", { p_msg: messageId });
  if (error) return { error: error.message };
  return { ok: true };
}

export async function blockUser(userId: string): Promise<{ ok?: boolean; error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Please log in." };
  const { error } = await supabase.from("blocks").insert({ blocker_id: user.id, blocked_id: userId });
  if (error && !/duplicate|unique/i.test(error.message)) return { error: "Could not block." };
  revalidatePath(`/messages/${userId}`);
  return { ok: true };
}

export async function unblockUser(userId: string): Promise<{ ok?: boolean; error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Please log in." };
  const { error } = await supabase.from("blocks").delete().eq("blocker_id", user.id).eq("blocked_id", userId);
  if (error) return { error: "Could not unblock." };
  revalidatePath(`/messages/${userId}`);
  return { ok: true };
}
