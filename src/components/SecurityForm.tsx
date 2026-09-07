"use client";

import { useState } from "react";
import Link from "next/link";
import { changePassword } from "@/app/dashboard/settings/actions";
import { PasswordInput } from "@/components/PasswordInput";

export function SecurityForm() {
  const [pw, setPw] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const res = await changePassword(pw);
    setSaving(false);
    if (res.error) setMsg({ text: res.error });
    else { setPw(""); setMsg({ ok: true, text: "Password updated." }); }
  }

  const input = "w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-brand";

  return (
    <div className="card p-6">
      <h2 className="font-semibold text-white">Change password</h2>
      <p className="mt-1 text-sm text-slate-400">Set a new password for your account.</p>
      <form onSubmit={onSubmit} className="mt-4 max-w-sm">
        <label className="text-sm font-semibold text-slate-300">New password</label>
        <PasswordInput value={pw} onChange={(e) => setPw(e.target.value)} className={`mt-1.5 ${input}`} placeholder="At least 6 characters" autoComplete="new-password" />
        {msg && <p className={`mt-3 text-sm ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</p>}
        <button type="submit" disabled={saving || pw.length < 6} className="btn-primary mt-4 px-6 py-2.5">{saving ? "Updating…" : "Update password"}</button>
      </form>
      <p className="mt-4 text-sm text-slate-500">
        Forgot your current password? <Link href="/forgot-password" className="font-semibold text-brand-light hover:underline">Reset it by email</Link>.
      </p>
    </div>
  );
}
