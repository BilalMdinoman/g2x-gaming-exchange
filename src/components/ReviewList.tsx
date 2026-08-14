import { Stars } from "@/components/Stars";
import type { ReviewView } from "@/lib/reviews";

function initials(name: string) {
  return name.charAt(0).toUpperCase();
}

export function ReviewItem({ review }: { review: ReviewView }) {
  return (
    <div className="card p-4">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-gradient-to-b from-brand to-[#1741B6] text-sm font-bold text-white">
          {review.reviewerAvatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={review.reviewerAvatar} alt="" className="h-full w-full object-cover" />
          ) : (
            initials(review.reviewerName)
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-white">{review.reviewerName}</p>
          <Stars rating={review.rating} />
        </div>
        <span className="shrink-0 text-xs text-slate-500">
          {new Date(review.createdAt).toLocaleDateString()}
        </span>
      </div>
      {review.comment && (
        <p className="mt-3 text-sm text-slate-300">{review.comment}</p>
      )}
    </div>
  );
}

export function ReviewList({ reviews }: { reviews: ReviewView[] }) {
  if (reviews.length === 0) {
    return (
      <p className="text-sm text-slate-400">No reviews yet.</p>
    );
  }
  return (
    <div className="space-y-3">
      {reviews.map((r) => (
        <ReviewItem key={r.id} review={r} />
      ))}
    </div>
  );
}
