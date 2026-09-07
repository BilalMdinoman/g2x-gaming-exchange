"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toggleFollow } from "@/app/social/actions";

export function FollowButton({
  targetId,
  initialFollowing,
  loggedIn,
  className = "",
  compact = false,
}: {
  targetId: string;
  initialFollowing: boolean;
  loggedIn: boolean;
  className?: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const [following, setFollowing] = useState(initialFollowing);
  const [hover, setHover] = useState(false);
  const [pending, start] = useTransition();

  function onClick() {
    if (!loggedIn) { router.push("/login"); return; }
    start(async () => {
      const res = await toggleFollow(targetId);
      if (!res.error) setFollowing(res.following);
      router.refresh();
    });
  }

  // Minimal icon variant for the feed: "+" to follow, ✓ when following.
  if (compact) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={pending}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        aria-label={following ? "Following" : "Follow"}
        title={following ? "Following — click to unfollow" : "Follow"}
        className={`flex h-8 w-8 items-center justify-center rounded-full border transition ${
          following
            ? hover
              ? "border-danger/50 bg-danger/10 text-danger"
              : "border-white/15 bg-white/5 text-brand-light"
            : "border-brand bg-brand/15 text-brand-light hover:bg-brand/25"
        } ${className}`}
      >
        {pending ? (
          <span className="text-xs">…</span>
        ) : following ? (
          <svg viewBox="0 0 24 24" width={15} height={15} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            {hover ? <><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></> : <path d="M20 6 9 17l-5-5" />}
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" aria-hidden>
            <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
          </svg>
        )}
      </button>
    );
  }

  const label = following ? (hover ? "Unfollow" : "Following") : "Follow";
  const base = following
    ? `btn-secondary ${hover ? "border-danger/50 text-danger" : ""}`
    : "btn-primary";

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className={`${base} ${className}`}
    >
      {pending ? "…" : label}
    </button>
  );
}
