"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { recordPayout } from "@/app/admin/actions";
import { createClient } from "@/lib/supabase/client";
import { formatNaira } from "@/lib/format";
import { Icon } from "@/components/Icon";

// Admin: record a manual payout to a seller (defaults to their outstanding balance).
export function AdminPayoutActions({
  sellerId,
  balance,
}: {
  sellerId: string;
  balance: number;
}) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState<string>(String(balance > 0 ? balance : ""));
  const [reference, setReference] = useState("");
  const [proof, setProof] = useState<File | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const amt = Number(amount);
    if (!amt || amt <= 0) {
      setError("Enter a valid amount.");
      return;
    }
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
          setError(`Proof upload failed: ${upErr.message}`);
          setPending(false);
          return;
        }
        proofUrl = supabase.storage.from("payout-proofs").getPublicUrl(path).data.publicUrl;
      }
    }

    const res = await recordPayout({ sellerId, amount: amt, reference, proofUrl });
    setPending(false);
    if (res.error) setError(res.error);
    else {
      setOpen(false);
      setReference("");
      setProof(null);
      router.refresh();
    }
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="btn-primary px-4 py-2 text-sm">
        Record payout
      </button>
    );
  }

  return (
    <form onSubmit={onSubmit} className="w-full max-w-sm space-y-2 rounded-xl border border-white/10 bg-surface p-3">
      <div>
        <label className="text-xs text-slate-400">Amount ({formatNaira(balance)} owed)</label>
        <input
          type="number"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="mt-1 w-full rounded-lg border border-white/10 bg-navy px-3 py-2 text-sm outline-none focus:border-brand"
          placeholder="Amount paid"
        />
      </div>
      <input
        value={reference}
        onChange={(e) => setReference(e.target.value)}
        className="w-full rounded-lg border border-white/10 bg-navy px-3 py-2 text-sm outline-none focus:border-brand"
        placeholder="Reference or note (optional)"
      />
      <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-400">
        <span className="btn-secondary px-3 py-1.5 text-xs">
          <Icon name="image" size={14} /> {proof ? "Change receipt" : "Attach receipt"}
        </span>
        {proof && <span className="truncate text-white/70">{proof.name}</span>}
        <input
          type="file"
          accept="image/*,application/pdf"
          className="hidden"
          onChange={(e) => setProof(e.target.files?.[0] ?? null)}
        />
      </label>
      {error && <p className="text-xs text-danger">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className="btn-primary px-4 py-2 text-sm">
          {pending ? "Saving…" : "Confirm payout"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="btn-secondary px-4 py-2 text-sm">
          Cancel
        </button>
      </div>
    </form>
  );
}
