"use client";

import { useState } from "react";
import { savePayoutDetails } from "@/app/dashboard/settings/actions";

type Details = {
  bank_name: string | null;
  account_name: string | null;
  account_number: string | null;
} | null;

export function PayoutDetailsForm({ details }: { details: Details }) {
  const [bankName, setBankName] = useState(details?.bank_name ?? "");
  const [accountName, setAccountName] = useState(details?.account_name ?? "");
  const [accountNumber, setAccountNumber] = useState(details?.account_number ?? "");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const res = await savePayoutDetails({ bankName, accountName, accountNumber });
    setSaving(false);
    setMsg(res.error ? { text: res.error } : { ok: true, text: "Payout details saved." });
  }

  const cls =
    "w-full rounded-xl border border-white/10 bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

  return (
    <form onSubmit={onSubmit} className="card p-6">
      <h2 className="font-semibold text-white">Payout details</h2>
      <p className="mt-1 text-sm text-slate-400">
        Where G2X sends your earnings after a sale completes. Only you and the
        G2X team can see this.
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-semibold text-white">Bank name</span>
          <input value={bankName} onChange={(e) => setBankName(e.target.value)} className={`mt-1.5 ${cls}`} placeholder="e.g. GTBank" />
        </label>
        <label className="block">
          <span className="text-sm font-semibold text-white">Account name</span>
          <input value={accountName} onChange={(e) => setAccountName(e.target.value)} className={`mt-1.5 ${cls}`} placeholder="Name on the account" />
        </label>
        <label className="block sm:col-span-2">
          <span className="text-sm font-semibold text-white">Account number</span>
          <input value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} className={`mt-1.5 ${cls}`} placeholder="10-digit account number" inputMode="numeric" />
        </label>
      </div>
      {msg && <p className={`mt-4 text-sm ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</p>}
      <button type="submit" disabled={saving} className="btn-primary mt-5 px-6 py-2.5">
        {saving ? "Saving…" : "Save payout details"}
      </button>
    </form>
  );
}
