"use client";

import { useState } from "react";
import { updateSettings } from "@/app/admin/actions";

export function SettingsForm({ settings }: { settings: any }) {
  const [bankName, setBankName] = useState(settings?.bank_name ?? "");
  const [accountName, setAccountName] = useState(settings?.account_name ?? "");
  const [accountNumber, setAccountNumber] = useState(settings?.account_number ?? "");
  const [instructions, setInstructions] = useState(settings?.payment_instructions ?? "");
  const [pct, setPct] = useState(String(settings?.commission_percentage ?? 5));
  const [flat, setFlat] = useState(String(settings?.commission_flat ?? 0));
  const [protectionHours, setProtectionHours] = useState(
    String(settings?.buyer_protection_hours ?? 24)
  );
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setMsg(null);
    const res = await updateSettings({
      bankName,
      accountName,
      accountNumber,
      paymentInstructions: instructions,
      commissionPercentage: Number(pct) || 0,
      commissionFlat: Number(flat) || 0,
      buyerProtectionHours: Number(protectionHours) || 0,
    });
    setPending(false);
    setMsg(res.error ? { text: res.error } : { ok: true, text: "Settings saved" });
  }

  const input =
    "mt-1 w-full rounded-xl border border-slate-200 bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

  return (
    <form onSubmit={onSubmit} className="max-w-2xl space-y-6">
      <div className="card space-y-4 p-5">
        <h2 className="font-semibold text-navy">Bank / payment details</h2>
        <p className="text-xs text-slate-500">
          Buyers see these on their order page as payment instructions.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-600">
            Bank name
            <input value={bankName} onChange={(e) => setBankName(e.target.value)} className={input} />
          </label>
          <label className="block text-sm font-medium text-slate-600">
            Account name
            <input value={accountName} onChange={(e) => setAccountName(e.target.value)} className={input} />
          </label>
        </div>
        <label className="block text-sm font-medium text-slate-600">
          Account number
          <input value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} className={input} />
        </label>
        <label className="block text-sm font-medium text-slate-600">
          Payment instructions
          <textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} rows={3} className={input} />
        </label>
      </div>

      <div className="card space-y-4 p-5">
        <h2 className="font-semibold text-navy">Commission</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-600">
            Percentage fee (%)
            <input value={pct} onChange={(e) => setPct(e.target.value.replace(/[^0-9.]/g, ""))} inputMode="decimal" className={input} />
          </label>
          <label className="block text-sm font-medium text-slate-600">
            Flat fee (₦)
            <input value={flat} onChange={(e) => setFlat(e.target.value.replace(/[^0-9]/g, ""))} inputMode="numeric" className={input} />
          </label>
        </div>
        <p className="text-xs text-slate-400">
          Buyer pays: price + (price × %) + flat. Seller receives the price.
        </p>
      </div>

      <div className="card space-y-4 p-5">
        <h2 className="font-semibold text-navy">Buyer protection</h2>
        <label className="block text-sm font-medium text-slate-600">
          Protection window (hours)
          <input
            value={protectionHours}
            onChange={(e) => setProtectionHours(e.target.value.replace(/[^0-9]/g, ""))}
            inputMode="numeric"
            className={input}
          />
        </label>
        <p className="text-xs text-slate-400">
          How long after delivery a buyer can report a problem on an order.
        </p>
      </div>

      {msg && (
        <p className={`rounded-xl p-3 text-sm ${msg.ok ? "bg-success/5 text-success" : "bg-danger/5 text-danger"}`}>
          {msg.text}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn-primary px-6 py-3">
        {pending ? "Saving…" : "Save settings"}
      </button>
    </form>
  );
}
