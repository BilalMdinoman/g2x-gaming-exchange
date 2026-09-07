"use client";

import { useRouter } from "next/navigation";

export function MessageButton({ targetId, canMessage, loggedIn }: { targetId: string; canMessage: boolean; loggedIn: boolean }) {
  const router = useRouter();

  if (!canMessage) {
    return (
      <button
        type="button"
        title="Follow this player to message them"
        onClick={() => { if (!loggedIn) router.push("/login"); }}
        className="btn-secondary cursor-not-allowed px-4 py-1.5 text-sm opacity-60"
      >
        Message
      </button>
    );
  }
  return (
    <button type="button" onClick={() => router.push(`/messages/${targetId}`)} className="btn-secondary px-4 py-1.5 text-sm">
      Message
    </button>
  );
}
