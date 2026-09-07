import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getFeed } from "@/lib/social";
import { isCurrentUserAdmin } from "@/lib/admin";
import { PostComposer } from "@/components/PostComposer";
import { PostCard } from "@/components/PostCard";
import { Icon } from "@/components/Icon";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Community",
  description: "Share, discover players and connect across the G2X gaming exchange.",
};

/* eslint-disable @typescript-eslint/no-explicit-any */

const GUIDELINES = [
  "Be respectful — no harassment, threats or abuse.",
  "One photo post per day keeps the feed fair for everyone.",
  "No spam, scams or sharing private contact details.",
  "Report anything suspicious so we can keep it safe.",
];

export default async function CommunityPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  let profile: any = null;
  const followingIds = new Set<string>();
  if (user) {
    const [{ data: p }, { data: f }] = await Promise.all([
      supabase.from("profiles").select("display_name, username, avatar_url").eq("id", user.id).maybeSingle(),
      supabase.from("follows").select("following_id").eq("follower_id", user.id),
    ]);
    profile = p;
    ((f as any[]) ?? []).forEach((r) => followingIds.add(r.following_id));
  }

  const [posts, isAdmin] = await Promise.all([getFeed({ limit: 30 }), isCurrentUserAdmin().catch(() => false)]);

  return (
    <div className="bg-surface min-h-[70vh]">
      <div className="border-b border-white/10 bg-navy">
        <div className="container-content py-8">
          <h1 className="text-2xl font-bold text-white">Community</h1>
          <p className="mt-1 text-sm text-slate-400">Share what&apos;s happening, discover players and connect across G2X.</p>
        </div>
      </div>

      <div className="container-content grid gap-6 py-8 lg:grid-cols-3">
        {/* feed */}
        <div className="space-y-5 lg:col-span-2">
          {user ? (
            <PostComposer userId={user.id} avatarUrl={profile?.avatar_url ?? null} name={profile?.display_name || profile?.username || "You"} />
          ) : (
            <div className="card flex items-center justify-between gap-3 p-4">
              <p className="text-sm text-slate-300">Log in to post, like and comment.</p>
              <Link href="/login" className="btn-primary shrink-0">Log in</Link>
            </div>
          )}

          {posts.length === 0 ? (
            <div className="card flex flex-col items-center justify-center py-16 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand/15 text-brand-light"><Icon name="chat" size={28} /></span>
              <h2 className="mt-4 text-lg font-semibold text-white">No posts yet</h2>
              <p className="mt-1 max-w-md text-sm text-slate-400">Be one of the first G2X players to share something with the community.</p>
            </div>
          ) : (
            posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                currentUserId={user?.id ?? null}
                isFollowingAuthor={followingIds.has(post.author.id)}
                isAdmin={isAdmin}
              />
            ))
          )}
        </div>

        {/* sidebar */}
        <aside className="space-y-6">
          <div className="card p-5">
            <h2 className="flex items-center gap-2 font-display text-sm font-semibold uppercase tracking-[0.14em] text-white">
              <Icon name="shield" size={16} className="text-brand-light" /> Community guidelines
            </h2>
            <ul className="mt-3 space-y-2.5">
              {GUIDELINES.map((g) => (
                <li key={g} className="flex gap-2 text-sm text-slate-400">
                  <Icon name="check" size={16} className="mt-0.5 shrink-0 text-brand-light" /> {g}
                </li>
              ))}
            </ul>
          </div>
          <div className="card p-5">
            <h2 className="font-display text-sm font-semibold uppercase tracking-[0.14em] text-white">Discover</h2>
            <div className="mt-3 space-y-2">
              <Link href="/players" className="flex items-center gap-3 rounded-xl border border-white/10 bg-navy/40 px-4 py-3 transition hover:border-brand/40">
                <Icon name="users" size={18} className="text-brand-light" />
                <span className="text-sm font-semibold text-white">Discover players</span>
                <Icon name="arrow-right" size={16} className="ml-auto text-brand-light" />
              </Link>
              <Link href="/arena" className="flex items-center gap-3 rounded-xl border border-white/10 bg-navy/40 px-4 py-3 transition hover:border-brand/40">
                <Icon name="swords" size={18} className="text-brand-light" />
                <span className="text-sm font-semibold text-white">Join a tournament</span>
                <Icon name="arrow-right" size={16} className="ml-auto text-brand-light" />
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
