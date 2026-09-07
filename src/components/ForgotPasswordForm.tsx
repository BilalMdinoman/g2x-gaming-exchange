"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

// Secure reset — uses Supabase's built-in resetPasswordForEmail. We never see
// or set the old password; Supabase emails a one-time recovery link that lands
// on /reset-password where the user sets a new password.
export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    if (error) setErr(error.message);
    else setSent(true);
  }

  const field = "mt-1.5 w-full rounded-xl border border-slate-200 bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

  if (sent) {
    return (
      <div className="text-center">
        <h1 className="text-xl font-bold text-navy">Check your email</h1>
        <p className="mt-2 text-sm text-slate-500">
          If an account exists for <span className="font-semibold text-navy">{email}</span>, we&apos;ve sent a secure link to reset your password.
        </p>
        <Link href="/login" className="btn-primary mt-6 inline-flex px-6 py-2.5">Back to login</Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit}>
      <h1 className="text-xl font-bold text-navy">Reset your password</h1>
      <p className="mt-1 text-sm text-slate-500">Enter your email and we&apos;ll send you a secure reset link.</p>
      <div className="mt-5">
        <label className="text-sm font-semibold text-navy">Email</label>
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className={field} />
      </div>
      {err && <p className="mt-3 text-sm text-danger">{err}</p>}
      <button type="submit" disabled={busy} className="btn-primary mt-5 w-full py-2.5 text-sm">
        {busy ? "Sending…" : "Send reset link"}
      </button>
      <p className="mt-4 text-center text-sm text-slate-500">
        Remembered it? <Link href="/login" className="font-semibold text-brand">Log in</Link>
      </p>
    </form>
  );
}
