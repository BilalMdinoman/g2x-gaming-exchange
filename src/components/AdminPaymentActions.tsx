"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { confirmPayment, rejectPayment } from "@/app/orders/actions";

export function AdminPaymentActions({ orderId }: { orderId: string }) {
  const [pending, setPending] = useState<"confirm" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function onConfirm() {
    setPending("confirm");
    setError(null);
    const res = await confirmPayment(orderId);
    setPending(null);
    if (res.error) setError(res.error);
    else router.refresh();
  }

  async function onReject() {
    const reason = window.prompt("Reason for rejecting this payment?") ?? "";
    setPending("reject");
    setError(null);
    const res = await rejectPayment(orderId, reason);
    setPending(null);
    if (res.error) setError(res.error);
    else router.refresh();
  }

  return (
    <div>
      <div className="flex gap-2">
        <button onClick={onConfirm} disabled={pending !== null} className="btn-primary px-4 py-2 text-sm">
          {pending === "confirm" ? "Confirming…" : "Confirm payment"}
        </button>
        <button
          onClick={onReject}
          disabled={pending !== null}
          className="btn-secondary border-danger/30 px-4 py-2 text-sm text-danger"
        >
          Reject
        </button>
      </div>
      {error && <p className="mt-2 text-xs text-danger">{error}</p>}
    </div>
  );
}
