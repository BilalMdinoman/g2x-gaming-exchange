"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { markPrizePaid, rejectPrizeClaim } from "@/app/admin/prizes/actions";
import { createClient } from "@/lib/supabase/client";
import { Icon } from "@/components/Icon";

// Admin/manager: mark a winner's prize claim as paid (reference + optional
// receipt) or reject it. Mirrors AdminPayoutActions.
export function AdminPrizeActions({ claimId }: { claimId: string }) {
  const [mode, setMode] = useState<null | "pay" | "reject">(null);
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [proof, setProof] = useState<File | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function onPay(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);

    let proofUrl: string | null = null;
    if (proof) {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const ext = (proof.name.split(".").pop() || "jpg").toLowerCase();
        const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from("payout-proofs")
          .upload(path, proof, { cacheControl: "3600", upsert: false });
        if (upErr) {
          setError(`Receipt upload failed: ${upErr.message}`);
          setPending(false);
          return;
        }
        proofUrl = supabase.storage.from("payout-proofs").getPublicUrl(path).data.publicUrl;
      }
    }

    const res = await markPrizePaid({ claimId, reference, proofUrl });
    setPending(false);
    if (res.error) setError(res.error);
    else {
      setMode(null);
      setReference("");
      setProof(null);
      router.refresh();
    }
  }

  async function onReject(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const res = await rejectPrizeClaim({ claimId, note });
    setPending(false);
    if (res.error) setError(res.error);
    else {
      setMode(null);
      setNote("");
      router.refresh();
    }
  }

  if (mode === null) {
    return (
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setMode("pay")} className="btn-primary px-4 py-2 text-sm">Mark paid</button>
        <button onClick={() => setMode("reject")} className="btn-secondary px-4 py-2 text-sm">Reject</button>
      </div>
    );
  }

  if (mode === "pay") {
    return (
      <form onSubmit={onPay} className="w-full max-w-sm space-y-2 rounded-xl border border-white/10 bg-surface p-3">
        <input
          value={reference}
          onChange={(e) => setReference(e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-navy px-3 py-2 text-sm outline-none focus:border-brand"
          placeholder="Payment reference (optional)"
        />
        <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-400">
          <span className="btn-secondary px-3 py-1.5 text-xs">
            <Icon name="image" size={14} /> {proof ? "Change receipt" : "Attach receipt"}
          </span>
          {proof && <span className="truncate text-white/70">{proof.name}</span>}
          <input type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => setProof(e.target.files?.[0] ?? null)} />
        </label>
        {error && <p className="text-xs text-danger">{error}</p>}
        <div className="flex gap-2">
          <button type="submit" disabled={pending} className="btn-primary px-4 py-2 text-sm">{pending ? "Saving…" : "Confirm paid"}</button>
          <button type="button" onClick={() => setMode(null)} className="btn-secondary px-4 py-2 text-sm">Cancel</button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={onReject} className="w-full max-w-sm space-y-2 rounded-xl border border-white/10 bg-surface p-3">
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        className="w-full rounded-lg border border-white/10 bg-navy px-3 py-2 text-sm outline-none focus:border-brand"
        placeholder="Reason (shown to the winner)"
      />
      {error && <p className="text-xs text-danger">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className="btn-primary px-4 py-2 text-sm">{pending ? "Saving…" : "Confirm reject"}</button>
        <button type="button" onClick={() => setMode(null)} className="btn-secondary px-4 py-2 text-sm">Cancel</button>
      </div>
    </form>
  );
}
