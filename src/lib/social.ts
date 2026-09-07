import { createClient } from "@/lib/supabase/server";

/* eslint-disable @typescript-eslint/no-explicit-any */

const SUPA_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export function postImageUrl(path: string | null): string | null {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  return `${SUPA_URL}/storage/v1/object/public/g2x-post-images/${path}`;
}

export type FeedAuthor = { id: string; display_name: string | null; username: string | null; avatar_url: string | null };
export type FeedPost = {
  id: string;
  content: string | null;
  imageUrl: string | null;
  created_at: string;
  author: FeedAuthor;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  mine: boolean;
};
export type PostComment = {
  id: string;
  content: string;
  created_at: string;
  author: FeedAuthor;
  mine: boolean;
};

const AUTHOR = "author:profiles!posts_author_id_fkey(id, display_name, username, avatar_url)";

async function decorate(rows: any[], userId: string | null): Promise<FeedPost[]> {
  if (rows.length === 0) return [];
  const supabase = await createClient();
  const ids = rows.map((r) => r.id);
  const [{ data: likes }, { data: comments }] = await Promise.all([
    supabase.from("post_likes").select("post_id, user_id").in("post_id", ids),
    supabase.from("post_comments").select("post_id").in("post_id", ids),
  ]);
  const likeCount: Record<string, number> = {};
  const likedByMe: Record<string, boolean> = {};
  (likes ?? []).forEach((l: any) => {
    likeCount[l.post_id] = (likeCount[l.post_id] ?? 0) + 1;
    if (userId && l.user_id === userId) likedByMe[l.post_id] = true;
  });
  const commentCount: Record<string, number> = {};
  (comments ?? []).forEach((c: any) => { commentCount[c.post_id] = (commentCount[c.post_id] ?? 0) + 1; });

  return rows.map((r) => {
    const author = Array.isArray(r.author) ? r.author[0] : r.author;
    return {
      id: r.id,
      content: r.content ?? null,
      imageUrl: postImageUrl(r.image_path),
      created_at: r.created_at,
      author: author ?? { id: r.author_id, display_name: null, username: null, avatar_url: null },
      likeCount: likeCount[r.id] ?? 0,
      commentCount: commentCount[r.id] ?? 0,
      likedByMe: !!likedByMe[r.id],
      mine: !!userId && r.author_id === userId,
    };
  });
}

// Newest-first community feed. Optionally filter to one author (profile posts).
export async function getFeed(opts: { limit?: number; authorId?: string } = {}): Promise<FeedPost[]> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    let q = supabase
      .from("posts")
      .select(`id, author_id, content, image_path, created_at, ${AUTHOR}`)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(opts.limit ?? 30);
    if (opts.authorId) q = q.eq("author_id", opts.authorId);
    const { data } = await q;
    return decorate((data as any[]) ?? [], user?.id ?? null);
  } catch {
    return [];
  }
}

export async function getPostComments(postId: string): Promise<PostComment[]> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    const { data } = await supabase
      .from("post_comments")
      .select("id, user_id, content, created_at, author:profiles!post_comments_user_id_fkey(id, display_name, username, avatar_url)")
      .eq("post_id", postId)
      .order("created_at", { ascending: true });
    return ((data as any[]) ?? []).map((c) => {
      const author = Array.isArray(c.author) ? c.author[0] : c.author;
      return { id: c.id, content: c.content, created_at: c.created_at, author, mine: !!user && c.user_id === user.id };
    });
  } catch {
    return [];
  }
}

// Follower / following counts for a profile + whether the current user follows.
export async function getFollowInfo(profileId: string): Promise<{ followers: number; following: number; isFollowing: boolean; isSelf: boolean }> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    const [{ count: followers }, { count: following }, mine] = await Promise.all([
      supabase.from("follows").select("follower_id", { count: "exact", head: true }).eq("following_id", profileId),
      supabase.from("follows").select("following_id", { count: "exact", head: true }).eq("follower_id", profileId),
      user
        ? supabase.from("follows").select("follower_id", { head: true, count: "exact" }).eq("follower_id", user.id).eq("following_id", profileId)
        : Promise.resolve({ count: 0 }),
    ]);
    return {
      followers: followers ?? 0,
      following: following ?? 0,
      isFollowing: (mine as any).count ? (mine as any).count > 0 : false,
      isSelf: !!user && user.id === profileId,
    };
  } catch {
    return { followers: 0, following: 0, isFollowing: false, isSelf: false };
  }
}

// Does the current user follow this profile? (used to gate the Message button)
export async function amFollowing(profileId: string): Promise<boolean> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return false;
    const { count } = await supabase.from("follows").select("follower_id", { head: true, count: "exact" }).eq("follower_id", user.id).eq("following_id", profileId);
    return (count ?? 0) > 0;
  } catch {
    return false;
  }
}
