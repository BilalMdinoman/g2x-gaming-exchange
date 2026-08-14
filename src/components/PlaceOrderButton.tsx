"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { placeOrder } from "@/app/orders/actions";

export function PlaceOrderButton({
  listingId,
  disabled,
}: {
  listingId: string;
  disabled?: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function onClick() {
    setPending(true);
    setError(null);
    const res = await placeOrder(listingId);
    if (res.error) {
      setError(res.error);
      setPending(false);
      return;
    }
    router.push(`/dashboard/orders/${res.orderId}`);
  }

  return (
    <div>
      <button
        onClick={onClick}
        disabled={disabled || pending}
        className="btn-primary w-full py-4 text-base disabled:opacity-60"
      >
        {pending ? "Placing order…" : "Place order"}
      </button>
      {error && (
        <p className="mt-2 rounded-xl bg-danger/5 p-2.5 text-xs text-danger">{error}</p>
      )}
    </div>
  );
}
