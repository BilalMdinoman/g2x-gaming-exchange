"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { deleteListing } from "@/app/dashboard/listings/actions";

export function ListingRowActions({ id, status }: { id: string; status: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const sold = status === "SOLD";

  async function onDelete() {
    if (!window.confirm("Delete this listing? It will be removed from the marketplace.")) return;
    setBusy(true);
    setError(null);
    const res = await deleteListing(id);
    setBusy(false);
    if (res.error) setError(res.error);
    else router.refresh();
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-2">
        <Link href={`/listing/${id}`} className="text-xs font-semibold text-brand-light hover:text-white">
          View
        </Link>
        {!sold && (
          <>
            <span className="text-white/20">·</span>
            <Link
              href={`/dashboard/listings/${id}/edit`}
              className="text-xs font-semibold text-brand-light hover:text-white"
            >
              Edit
            </Link>
            <span className="text-white/20">·</span>
            <button
              onClick={onDelete}
              disabled={busy}
              className="text-xs font-semibold text-danger hover:text-[#f87171]"
            >
              {busy ? "…" : "Delete"}
            </button>
          </>
        )}
      </div>
      {error && <p className="text-[11px] text-danger">{error}</p>}
    </div>
  );
}
