import { Icon } from "@/components/Icon";

export function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-sm font-semibold text-navy">
      <Icon name="star" size={15} className="fill-pending text-pending" />
      {rating.toFixed(1)}
    </span>
  );
}
