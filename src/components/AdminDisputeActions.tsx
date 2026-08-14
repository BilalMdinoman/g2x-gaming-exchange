"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { resolveDispute } from "@/app/disputes/actions";

// Admin-only. Resolve a dispute by refunding the buyer or releasing the sale
// to the seller. A shared note explains the decision (recorded in the thread).
export function AdminDisputeActions({ orderId }: { orderId: string }) {
  const [note, setNote] = useState("");
  const [pending, setPending] = useState<"REFUND" | "RELEASE" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function resolve(outcome: "REFUND" | "RELEASE") {
    const label =
      outcome === "REFUND" ? "refund the buyer" : "release the sale to the seller";
    if (!window.confirm(`Resolve this dispute and ${label}? This cannot be undone.`)) return;
    setPending(outcome);
    setError(null);
    const res = await resolveDispute(orderId, outcome, note.trim());
    setPending(null);
    if (res.error) setError(res.error);
    else router.refresh();
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-sm font-semibold text-navy">Resolve this dispute</p>
      <p className="mt-0.5 text-xs text-slate-500">
        Review the thread and order history, then decide. Only verify money
        movements independently before releasing to a seller.
      </p>
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={2}
        placeholder="Reason or note for this decision (shared with both parties)…"
        className="mt-3 w-full rounded-xl border border-slate-200 bg-surface px-4 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
      />
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <button
          onClick={() => resolve("REFUND")}
          disabled={pending !== null}
          className="btn-secondary flex-1 border-danger/30 py-2.5 text-sm text-danger"
        >
          {pending === "REFUND" ? "Refunding…" : "Refund buyer"}
        </button>
        <button
          onClick={() => resolve("RELEASE")}
          disabled={pending !== null}
          className="btn-primary flex-1 py-2.5 text-sm"
        >
          {pending === "RELEASE" ? "Releasing…" : "Release to seller"}
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}
