"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Icon } from "@/components/Icon";
import { FollowButton } from "@/components/FollowButton";
import { EmojiPicker } from "@/components/EmojiPicker";
import { toggleLike, addComment, deleteComment, deletePost, toggleCommentLike } from "@/app/social/actions";
import type { FeedPost } from "@/lib/social";

/* eslint-disable @typescript-eslint/no-explicit-any */

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d`;
  return new Date(iso).toLocaleDateString("en-NG", { day: "numeric", month: "short" });
}

function Avatar({ url, name, size = 40 }: { url: string | null; name: string; size?: number }) {
  return (
    <span className="flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand/20 font-bold text-brand-light" style={{ width: size, height: size, fontSize: size / 2.6 }}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="h-full w-full object-cover" />
      ) : (name || "U").charAt(0).toUpperCase()}
    </span>
  );
}

export function PostCard({
  post,
  currentUserId,
  isFollowingAuthor,
  isAdmin = false,
}: {
  post: FeedPost;
  currentUserId: string | null;
  isFollowingAuthor: boolean;
  isAdmin?: boolean;
}) {
  const router = useRouter();
  const [liked, setLiked] = useState(post.likedByMe);
  const [likes, setLikes] = useState(post.likeCount);
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<any[] | null>(null);
  const [commentText, setCommentText] = useState("");
  const [replyTarget, setReplyTarget] = useState<{ id: string; name: string } | null>(null);
  const [pending, start] = useTransition();

  const name = post.author.display_name || post.author.username || "G2X Player";

  function onLike() {
    if (!currentUserId) { router.push("/login"); return; }
    setLiked((v) => !v);
    setLikes((n) => (liked ? n - 1 : n + 1));
    start(async () => { await toggleLike(post.id); });
  }

  async function loadComments() {
    const supabase = createClient();
    const { data } = await supabase
      .from("post_comments")
      .select("id, content, created_at, user_id, parent_id, author:profiles!post_comments_user_id_fkey(display_name, username, avatar_url)")
      .eq("post_id", post.id)
      .order("created_at", { ascending: true });
    const rows = ((data as any[]) ?? []).map((c) => ({ ...c, author: Array.isArray(c.author) ? c.author[0] : c.author }));
    // like counts + which ones I liked
    const ids = rows.map((r) => r.id);
    if (ids.length) {
      const { data: cl } = await supabase.from("comment_likes").select("comment_id, user_id").in("comment_id", ids);
      const cnt: Record<string, number> = {};
      const mineSet: Record<string, boolean> = {};
      ((cl as any[]) ?? []).forEach((l) => { cnt[l.comment_id] = (cnt[l.comment_id] ?? 0) + 1; if (currentUserId && l.user_id === currentUserId) mineSet[l.comment_id] = true; });
      rows.forEach((r) => { r.likeCount = cnt[r.id] ?? 0; r.likedByMe = !!mineSet[r.id]; });
    }
    setComments(rows);
  }
  function toggleComments() {
    const next = !open;
    setOpen(next);
    if (next && comments === null) loadComments();
  }
  function submitComment() {
    if (!currentUserId) { router.push("/login"); return; }
    const body = commentText.trim();
    if (!body) return;
    start(async () => {
      const res = await addComment(post.id, body, replyTarget?.id ?? null);
      if (!res.error) { setCommentText(""); setReplyTarget(null); await loadComments(); }
    });
  }
  function likeComment(c: any) {
    if (!currentUserId) { router.push("/login"); return; }
    setComments((prev) => (prev ?? []).map((x) => x.id === c.id ? { ...x, likedByMe: !x.likedByMe, likeCount: (x.likeCount ?? 0) + (x.likedByMe ? -1 : 1) } : x));
    start(async () => { await toggleCommentLike(c.id); });
  }
  function removeComment(id: string) {
    start(async () => { await deleteComment(id); await loadComments(); });
  }
  function removePost() {
    if (!confirm("Delete this post?")) return;
    start(async () => { await deletePost(post.id); router.refresh(); });
  }

  return (
    <div className="card p-4">
      {/* header */}
      <div className="flex items-start gap-3">
        <Link href={`/players/${post.author.id}`}><Avatar url={post.author.avatar_url} name={name} /></Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Link href={`/players/${post.author.id}`} className="truncate font-semibold text-white hover:text-brand-light">{name}</Link>
            {post.author.username && <span className="truncate text-xs text-slate-500">@{post.author.username}</span>}
            <span className="text-xs text-slate-600">· {timeAgo(post.created_at)}</span>
          </div>
        </div>
        {post.mine ? (
          <button onClick={removePost} className="text-slate-500 hover:text-danger" aria-label="Delete post"><Icon name="trash" size={16} /></button>
        ) : (
          <FollowButton targetId={post.author.id} initialFollowing={isFollowingAuthor} loggedIn={!!currentUserId} compact />
        )}
      </div>

      {/* content */}
      {post.content && <p className="mt-3 whitespace-pre-wrap text-sm text-slate-200">{post.content}</p>}
      {post.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={post.imageUrl} alt="" className="mt-3 max-h-[520px] w-full rounded-xl border border-white/10 object-cover" />
      )}

      {/* actions */}
      <div className="mt-3 flex items-center gap-5 border-t border-white/5 pt-3 text-sm">
        <button onClick={onLike} className={`inline-flex items-center gap-1.5 ${liked ? "text-danger" : "text-slate-400 hover:text-white"}`}>
          <Icon name="heart" size={16} /> {likes > 0 && likes}
        </button>
        <button onClick={toggleComments} className="inline-flex items-center gap-1.5 text-slate-400 hover:text-white">
          <Icon name="chat" size={16} /> {post.commentCount > 0 && post.commentCount}
        </button>
        <Link href={`/players/${post.author.id}`} className="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold text-brand-light hover:text-white">
          View profile
        </Link>
      </div>

      {/* comments */}
      {open && (
        <div className="mt-3 space-y-3 border-t border-white/5 pt-3">
          {currentUserId && (
            <div>
              {replyTarget && (
                <div className="mb-1 flex items-center gap-2 text-[11px] text-slate-400">
                  Replying to <span className="font-semibold text-brand-light">{replyTarget.name}</span>
                  <button onClick={() => setReplyTarget(null)} className="text-slate-500 hover:text-white"><Icon name="close" size={12} /></button>
                </div>
              )}
              <div className="flex items-center gap-1">
                <input
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value.slice(0, 1000))}
                  onKeyDown={(e) => { if (e.key === "Enter") submitComment(); }}
                  placeholder={replyTarget ? `Reply to ${replyTarget.name}…` : "Write a comment…"}
                  className="w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white outline-none placeholder:text-slate-500 focus:border-brand"
                />
                <EmojiPicker onPick={(e) => setCommentText((t) => (t + e).slice(0, 1000))} />
                <button onClick={submitComment} disabled={pending} className="btn-primary shrink-0 px-3 py-1.5 text-xs">{replyTarget ? "Reply" : "Post"}</button>
              </div>
            </div>
          )}
          {comments === null ? (
            <p className="text-xs text-slate-500">Loading…</p>
          ) : comments.length === 0 ? (
            <p className="text-xs text-slate-500">No comments yet.</p>
          ) : (
            comments.filter((c) => !c.parent_id).map((c) => {
              const replies = comments.filter((r) => r.parent_id === c.id);
              return (
                <div key={c.id}>
                  {renderComment(c)}
                  {replies.length > 0 && (
                    <div className="mt-2 space-y-2 border-l border-white/10 pl-4">
                      {replies.map((r) => renderComment(r))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );

  function renderComment(c: any) {
    const cn = c.author?.display_name || c.author?.username || "Player";
    const mine = currentUserId && c.user_id === currentUserId;
    return (
      <div className="flex items-start gap-2.5">
        <Link href={`/players/${c.user_id}`}><Avatar url={c.author?.avatar_url ?? null} name={cn} size={30} /></Link>
        <div className="min-w-0 flex-1">
          <div className="rounded-lg bg-white/[0.03] px-3 py-2">
            <div className="flex items-center gap-2">
              <Link href={`/players/${c.user_id}`} className="truncate text-xs font-semibold text-white hover:text-brand-light">{cn}</Link>
              <span className="text-[10px] text-slate-500">{timeAgo(c.created_at)}</span>
              {(mine || isAdmin) && (
                <button onClick={() => removeComment(c.id)} className="ml-auto text-slate-500 hover:text-danger" aria-label="Delete comment"><Icon name="trash" size={12} /></button>
              )}
            </div>
            <p className="mt-0.5 whitespace-pre-wrap text-sm text-slate-200">{c.content}</p>
          </div>
          <div className="mt-1 flex items-center gap-4 pl-1 text-[11px]">
            <button onClick={() => likeComment(c)} className={`inline-flex items-center gap-1 ${c.likedByMe ? "text-danger" : "text-slate-500 hover:text-white"}`}>
              <Icon name="heart" size={12} /> {c.likeCount > 0 ? c.likeCount : "Like"}
            </button>
            {!c.parent_id && currentUserId && (
              <button onClick={() => { setReplyTarget({ id: c.id, name: cn }); }} className="text-slate-500 hover:text-white">Reply</button>
            )}
          </div>
        </div>
      </div>
    );
  }
}
