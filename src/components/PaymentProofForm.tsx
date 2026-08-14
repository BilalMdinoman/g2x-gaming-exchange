"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { submitPaymentProof } from "@/app/orders/actions";
import { createClient } from "@/lib/supabase/client";

export function PaymentProofForm({
  orderId,
  defaultAmount,
}: {
  orderId: string;
  defaultAmount: number;
}) {
  const [reference, setReference] = useState(orderId);
  const [amount, setAmount] = useState(String(defaultAmount));
  const [note, setNote] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const router = useRouter();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!reference.trim() || !amount) {
      setError("Please enter the payment reference and amount.");
      return;
    }
    setPending(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setError("Your session expired. Please log in again.");
        setPending(false);
        return;
      }

      let screenshotPath: string | null = null;
      if (file) {
        const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
        const path = `${user.id}/${orderId}/${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from("payment-proofs")
          .upload(path, file, { upsert: false });
        if (upErr) {
          setError(`Could not upload screenshot: ${upErr.message}`);
          setPending(false);
          return;
        }
        screenshotPath = path;
      }

      const res = await submitPaymentProof({
        orderId,
        reference: reference.trim(),
        amount: Number(amount),
        note: note.trim(),
        screenshotUrl: screenshotPath,
      });
      setPending(false);
      if (res.error) {
        setError(res.error);
        return;
      }
      router.refresh();
    } catch {
      setPending(false);
      setError("Something went wrong. Please try again.");
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-5 space-y-4 border-t border-slate-100 pt-5">
      <h3 className="text-sm font-semibold text-navy">I have made payment</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="text-xs font-medium text-slate-500">Payment reference</label>
          <input
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2.5 text-sm outline-none focus:border-brand"
          />
        </div>
        <div>
          <label className="text-xs font-medium text-slate-500">Amount paid (₦)</label>
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ""))}
            inputMode="numeric"
            className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2.5 text-sm outline-none focus:border-brand"
          />
        </div>
      </div>
      <div>
        <label className="text-xs font-medium text-slate-500">Note (optional)</label>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Anything the reviewer should know"
          className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2.5 text-sm outline-none focus:border-brand"
        />
      </div>
      <div>
        <label className="text-xs font-medium text-slate-500">
          Payment screenshot (recommended)
        </label>
        <input
          ref={fileInput}
          type="file"
          accept="image/*,application/pdf"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="mt-1 block w-full text-sm text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-brand/10 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-brand"
        />
        {file && <p className="mt-1 text-xs text-slate-400">Selected: {file.name}</p>}
      </div>

      {error && <p className="rounded-xl bg-danger/5 p-2.5 text-sm text-danger">{error}</p>}

      <button type="submit" disabled={pending} className="btn-primary w-full py-3">
        {pending ? "Submitting…" : "Submit payment proof"}
      </button>
      <p className="text-center text-xs text-slate-400">
        Your proof is private, only you and an authorized admin can see it.
      </p>
    </form>
  );
}
