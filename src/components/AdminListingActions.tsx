"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { approveListing, rejectListing } from "@/app/admin/actions";

export function AdminListingActions({ listingId }: { listingId: string }) {
  const [pending, setPending] = useState<"approve" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function onApprove() {
    setPending("approve");
    setError(null);
    const res = await approveListing(listingId);
    setPending(null);
    if (res.error) setError(res.error);
    else router.refresh();
  }

  async function onReject() {
    const reason = window.prompt("Reason for rejection (shown to seller)?") ?? "";
    setPending("reject");
    setError(null);
    const res = await rejectListing(listingId, reason);
    setPending(null);
    if (res.error) setError(res.error);
    else router.refresh();
  }

  return (
    <div>
      <div className="flex gap-2">
        <button onClick={onApprove} disabled={pending !== null} className="btn-primary px-4 py-2 text-sm">
          {pending === "approve" ? "Approving…" : "Approve"}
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
