"use client";

import { useRouter } from "next/navigation";

export function BuyButton({
  listingId,
  isLoggedIn,
}: {
  listingId: string;
  isLoggedIn: boolean;
}) {
  const router = useRouter();

  function onClick() {
    if (!isLoggedIn) {
      router.push(`/login?redirect=/checkout/${listingId}`);
      return;
    }
    router.push(`/checkout/${listingId}`);
  }

  return (
    <button onClick={onClick} className="btn-primary py-2.5 text-sm">
      Buy Now
    </button>
  );
}
