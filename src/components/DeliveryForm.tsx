"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { deliverAccount } from "@/app/orders/actions";

export function DeliveryForm({ orderId }: { orderId: string }) {
  const [content, setContent] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (content.trim().length < 10) {
      setError("Please enter the account handover details.");
      return;
    }
    setPending(true);
    setError(null);
    const res = await deliverAccount(orderId, content.trim());
    setPending(false);
    if (res.error) setError(res.error);
    else router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-3">
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        rows={5}
        placeholder="Enter the account handover details for the buyer, e.g. login email, password, recovery info, and any steps to transfer ownership."
        className="w-full rounded-xl border border-slate-200 bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
      />
      <p className="rounded-xl bg-pending/10 p-3 text-xs text-[#B45309]">
        These details are shared privately with the buyer only. Never arrange
        payment or contact outside the platform.
      </p>
      {error && <p className="rounded-xl bg-danger/5 p-2.5 text-sm text-danger">{error}</p>}
      <button type="submit" disabled={pending} className="btn-primary w-full py-3">
        {pending ? "Delivering…" : "Deliver account to buyer"}
      </button>
    </form>
  );
}
