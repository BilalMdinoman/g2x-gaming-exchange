"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";
import { submitReview } from "@/app/orders/review-actions";

export function ReviewForm({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (rating < 1) {
      setError("Please choose a star rating.");
      return;
    }
    setBusy(true);
    setError(null);
    const res = await submitReview(orderId, rating, comment);
    setBusy(false);
    if (res.error) setError(res.error);
    else router.refresh();
  }

  const shown = hover || rating;

  return (
    <form onSubmit={onSubmit} className="card p-5">
      <h3 className="font-semibold text-white">Rate the seller</h3>
      <p className="mt-1 text-sm text-slate-400">
        Your order is complete. How was your experience?
      </p>

      <div className="mt-3 flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setRating(n)}
            onMouseEnter={() => setHover(n)}
            onMouseLeave={() => setHover(0)}
            aria-label={`${n} star${n === 1 ? "" : "s"}`}
            className="p-1"
          >
            <Icon
              name="star"
              size={28}
              className={n <= shown ? "text-pending" : "text-white/20"}
            />
          </button>
        ))}
      </div>

      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        rows={3}
        maxLength={500}
        placeholder="Share a few words about the seller (optional)"
        className="mt-3 w-full rounded-xl border border-white/10 bg-surface px-4 py-3 text-sm text-white outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
      />

      {error && <p className="mt-3 text-sm text-danger">{error}</p>}

      <button type="submit" disabled={busy} className="btn-primary mt-4 px-6 py-2.5">
        {busy ? "Submitting…" : "Submit review"}
      </button>
    </form>
  );
}
