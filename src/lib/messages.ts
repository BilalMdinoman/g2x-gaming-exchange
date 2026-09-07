import { createClient } from "@/lib/supabase/server";

/* eslint-disable @typescript-eslint/no-explicit-any */

export type ConversationSummary = {
  conversationId: string;
  other: { id: string; display_name: string | null; username: string | null; avatar_url: string | null };
  lastMessage: string | null;
  lastAt: string | null;
  unread: number;
};

export type ThreadMessage = {
  id: string;
  sender_id: string;
  content: string;
  created_at: string;
  mine: boolean;
  reply_to: string | null;
  edited: boolean;
  deleted: boolean;
};

// All of my conversations with the other participant + last message + unread.
export async function getConversations(): Promise<ConversationSummary[]> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return [];

    const { data: myParts } = await supabase.from("conversation_participants").select("conversation_id").eq("user_id", user.id);
    const convIds = ((myParts as any[]) ?? []).map((r) => r.conversation_id);
    if (convIds.length === 0) return [];

    const [{ data: others }, { data: msgs }] = await Promise.all([
      supabase
        .from("conversation_participants")
        .select("conversation_id, user_id, other:profiles!conversation_participants_user_id_fkey(id, display_name, username, avatar_url)")
        .in("conversation_id", convIds)
        .neq("user_id", user.id),
      supabase.from("messages").select("conversation_id, sender_id, content, created_at, read_at").in("conversation_id", convIds).order("created_at", { ascending: false }),
    ]);

    const otherByConv: Record<string, any> = {};
    ((others as any[]) ?? []).forEach((r) => { otherByConv[r.conversation_id] = Array.isArray(r.other) ? r.other[0] : r.other; });

    const last: Record<string, any> = {};
    const unread: Record<string, number> = {};
    ((msgs as any[]) ?? []).forEach((m) => {
      if (!last[m.conversation_id]) last[m.conversation_id] = m;
      if (m.sender_id !== user.id && !m.read_at) unread[m.conversation_id] = (unread[m.conversation_id] ?? 0) + 1;
    });

    return convIds
      .map((cid) => ({
        conversationId: cid,
        other: otherByConv[cid] ?? { id: "", display_name: null, username: null, avatar_url: null },
        lastMessage: last[cid]?.content ?? null,
        lastAt: last[cid]?.created_at ?? null,
        unread: unread[cid] ?? 0,
      }))
      .sort((a, b) => (b.lastAt ? Date.parse(b.lastAt) : 0) - (a.lastAt ? Date.parse(a.lastAt) : 0));
  } catch {
    return [];
  }
}

export type Friend = { id: string; display_name: string | null; username: string | null; avatar_url: string | null; online: boolean };

// Friends = mutual follows (I follow them AND they follow me). Online first.
export async function getFriends(): Promise<Friend[]> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return [];
    const [{ data: iFollow }, { data: followMe }] = await Promise.all([
      supabase.from("follows").select("following_id").eq("follower_id", user.id),
      supabase.from("follows").select("follower_id").eq("following_id", user.id),
    ]);
    const following = new Set(((iFollow as any[]) ?? []).map((r) => r.following_id));
    const mutual = ((followMe as any[]) ?? []).map((r) => r.follower_id).filter((id) => following.has(id));
    if (mutual.length === 0) return [];

    let rows: any[] = [];
    const full = await supabase.from("profiles").select("id, display_name, username, avatar_url, last_seen_at").in("id", mutual);
    if (full.error && /column|does not exist|schema cache/i.test(full.error.message)) {
      const base = await supabase.from("profiles").select("id, display_name, username, avatar_url").in("id", mutual);
      rows = (base.data as any[]) ?? [];
    } else {
      rows = (full.data as any[]) ?? [];
    }
    const now = Date.now();
    return rows
      .map((r) => ({ id: r.id, display_name: r.display_name, username: r.username, avatar_url: r.avatar_url, online: r.last_seen_at ? now - new Date(r.last_seen_at).getTime() < 2 * 60 * 1000 : false }))
      .sort((a, b) => Number(b.online) - Number(a.online));
  } catch {
    return [];
  }
}

export async function getUnreadMessageCount(): Promise<number> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return 0;
    const { data: myParts } = await supabase.from("conversation_participants").select("conversation_id").eq("user_id", user.id);
    const convIds = ((myParts as any[]) ?? []).map((r) => r.conversation_id);
    if (convIds.length === 0) return 0;
    const { count } = await supabase.from("messages").select("id", { count: "exact", head: true }).in("conversation_id", convIds).neq("sender_id", user.id).is("read_at", null);
    return count ?? 0;
  } catch {
    return 0;
  }
}

// The thread between me and another user (messages + their identity + gating).
export async function getThreadWith(otherId: string): Promise<{
  other: { id: string; display_name: string | null; username: string | null; avatar_url: string | null } | null;
  otherLastSeen: string | null;
  conversationId: string | null;
  messages: ThreadMessage[];
  canSend: boolean;      // I follow them
  blockedByThem: boolean;
  iBlockedThem: boolean;
} | null> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    let other: any = null;
    let otherLastSeen: string | null = null;
    const full = await supabase.from("profiles").select("id, display_name, username, avatar_url, last_seen_at").eq("id", otherId).maybeSingle();
    if (full.error && /column|does not exist|schema cache/i.test(full.error.message)) {
      const base = await supabase.from("profiles").select("id, display_name, username, avatar_url").eq("id", otherId).maybeSingle();
      other = base.data;
    } else {
      other = full.data;
      otherLastSeen = (full.data as any)?.last_seen_at ?? null;
    }
    if (!other) return null;

    // find shared conversation (if any)
    const { data: mine } = await supabase.from("conversation_participants").select("conversation_id").eq("user_id", user.id);
    const myIds = ((mine as any[]) ?? []).map((r) => r.conversation_id);
    let messages: ThreadMessage[] = [];
    let convId: string | null = null;
    if (myIds.length) {
      const { data: shared } = await supabase.from("conversation_participants").select("conversation_id").eq("user_id", otherId).in("conversation_id", myIds).limit(1).maybeSingle();
      convId = (shared as any)?.conversation_id ?? null;
      if (convId) {
        const { data: msgs } = await supabase.from("messages").select("id, sender_id, content, created_at, reply_to, edited_at, deleted_at").eq("conversation_id", convId).order("created_at", { ascending: true });
        messages = ((msgs as any[]) ?? []).map((m) => ({
          id: m.id, sender_id: m.sender_id, content: m.content, created_at: m.created_at,
          mine: m.sender_id === user.id, reply_to: m.reply_to ?? null, edited: !!m.edited_at, deleted: !!m.deleted_at,
        }));
      }
    }

    const [{ count: iFollow }, { count: theyBlock }, { count: iBlock }] = await Promise.all([
      supabase.from("follows").select("follower_id", { head: true, count: "exact" }).eq("follower_id", user.id).eq("following_id", otherId),
      supabase.from("blocks").select("blocker_id", { head: true, count: "exact" }).eq("blocker_id", otherId).eq("blocked_id", user.id),
      supabase.from("blocks").select("blocker_id", { head: true, count: "exact" }).eq("blocker_id", user.id).eq("blocked_id", otherId),
    ]);

    return {
      other,
      otherLastSeen,
      conversationId: convId,
      messages,
      canSend: (iFollow ?? 0) > 0,
      blockedByThem: (theyBlock ?? 0) > 0,
      iBlockedThem: (iBlock ?? 0) > 0,
    };
  } catch {
    return null;
  }
}
