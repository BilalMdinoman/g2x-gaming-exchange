"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toggleFavorite } from "@/app/favorites/actions";
import { Icon } from "@/components/Icon";

export function FavoriteButton({
  listingId,
  initial,
  className = "",
}: {
  listingId: string;
  initial: boolean;
  className?: string;
}) {
  const [favorited, setFavorited] = useState(initial);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function onClick() {
    startTransition(async () => {
      const res = await toggleFavorite(listingId);
      if (res.needsLogin) {
        router.push(`/login?redirect=/listing/${listingId}`);
        return;
      }
      if (!res.error) setFavorited(res.favorited);
    });
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      className={`btn-secondary py-3 ${favorited ? "border-danger/40 text-danger" : ""} ${className}`}
    >
      <Icon name="heart" size={16} className={favorited ? "fill-danger" : ""} />
      {favorited ? "Saved" : "Save"}
    </button>
  );
}
