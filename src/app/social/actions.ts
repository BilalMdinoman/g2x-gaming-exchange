"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/* eslint-disable @typescript-eslint/no-explicit-any */

async function uid() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, userId: user?.id ?? null };
}

// Follow / unfollow — reflects real DB state.
export async function toggleFollow(targetId: string): Promise<{ following: boolean; error?: string }> {
  const { supabase, userId } = await uid();
  if (!userId) return { following: false, error: "Please log in." };
  if (userId === targetId) return { following: false, error: "You can't follow yourself." };

  const { data: existing } = await supabase.from("follows").select("follower_id").eq("follower_id", userId).eq("following_id", targetId).maybeSingle();
  if (existing) {
    const { error } = await supabase.from("follows").delete().eq("follower_id", userId).eq("following_id", targetId);
    if (error) return { following: true, error: "Could not unfollow." };
    revalidatePath(`/players/${targetId}`);
    return { following: false };
  }
  const { error } = await supabase.from("follows").insert({ follower_id: userId, following_id: targetId });
  if (error) {
    if (/does not exist|schema cache/i.test(error.message)) return { following: false, error: "Run migration 0030 first." };
    return { following: false, error: "Could not follow." };
  }
  revalidatePath(`/players/${targetId}`);
  return { following: true };
}

// Create a post via the server-side create_post (enforces char + photo limits).
export async function createPost(content: string, imagePath: string | null): Promise<{ id?: string; error?: string }> {
  const { supabase, userId } = await uid();
  if (!userId) return { error: "Please log in." };
  const { data, error } = await supabase.rpc("create_post", { p_content: content, p_image_path: imagePath });
  if (error) {
    if (/does not exist|schema cache|find the function/i.test(error.message)) return { error: "Run migration 0030 first." };
    return { error: error.message };
  }
  revalidatePath("/community");
  revalidatePath(`/players/${userId}`);
  return { id: data as string };
}

export async function deletePost(postId: string): Promise<{ ok?: boolean; error?: string }> {
  const { supabase, userId } = await uid();
  if (!userId) return { error: "Please log in." };
  const { error } = await supabase.from("posts").update({ deleted_at: new Date().toISOString() }).eq("id", postId);
  if (error) return { error: "Could not delete post." };
  revalidatePath("/community");
  revalidatePath(`/players/${userId}`);
  return { ok: true };
}

export async function toggleLike(postId: string): Promise<{ liked: boolean; error?: string }> {
  const { supabase, userId } = await uid();
  if (!userId) return { liked: false, error: "Please log in." };
  const { data: existing } = await supabase.from("post_likes").select("post_id").eq("post_id", postId).eq("user_id", userId).maybeSingle();
  if (existing) {
    await supabase.from("post_likes").delete().eq("post_id", postId).eq("user_id", userId);
    revalidatePath("/community");
    return { liked: false };
  }
  const { error } = await supabase.from("post_likes").insert({ post_id: postId, user_id: userId });
  if (error) return { liked: false, error: "Could not like." };
  revalidatePath("/community");
  return { liked: true };
}

export async function addComment(postId: string, content: string, parentId: string | null = null): Promise<{ ok?: boolean; error?: string }> {
  const { supabase, userId } = await uid();
  if (!userId) return { error: "Please log in." };
  const body = content.trim();
  if (!body) return { error: "Write a comment." };
  if (body.length > 1000) return { error: "Comment is too long (max 1000)." };
  const { error } = await supabase.from("post_comments").insert({ post_id: postId, user_id: userId, content: body, parent_id: parentId });
  if (error) return { error: "Could not post comment." };
  revalidatePath("/community");
  return { ok: true };
}

export async function toggleCommentLike(commentId: string): Promise<{ liked: boolean; error?: string }> {
  const { supabase, userId } = await uid();
  if (!userId) return { liked: false, error: "Please log in." };
  const { data: existing } = await supabase.from("comment_likes").select("comment_id").eq("comment_id", commentId).eq("user_id", userId).maybeSingle();
  if (existing) {
    await supabase.from("comment_likes").delete().eq("comment_id", commentId).eq("user_id", userId);
    return { liked: false };
  }
  const { error } = await supabase.from("comment_likes").insert({ comment_id: commentId, user_id: userId });
  if (error) {
    if (/does not exist|schema cache/i.test(error.message)) return { liked: false, error: "Run migration 0032 first." };
    return { liked: false, error: "Could not like." };
  }
  return { liked: true };
}

export async function deleteComment(commentId: string): Promise<{ ok?: boolean; error?: string }> {
  const { supabase, userId } = await uid();
  if (!userId) return { error: "Please log in." };
  const { error } = await supabase.from("post_comments").delete().eq("id", commentId);
  if (error) return { error: "Could not delete comment." };
  revalidatePath("/community");
  return { ok: true };
}
