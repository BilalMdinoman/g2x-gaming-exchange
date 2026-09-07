"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { PasswordInput } from "@/components/PasswordInput";

// Lands here from the emailed recovery link. Supabase auto-creates a recovery
// session from the URL; the user sets a new password via updateUser.
export function ResetPasswordForm() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getSession().then(({ data }) => { if (data.session) setReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || (event === "SIGNED_IN" && session)) setReady(true);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 6) { setMsg({ text: "Password must be at least 6 characters." }); return; }
    setBusy(true);
    setMsg(null);
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) setMsg({ text: error.message });
    else {
      setMsg({ ok: true, text: "Password updated. Redirecting…" });
      setTimeout(() => { router.push("/dashboard"); router.refresh(); }, 1200);
    }
  }

  const field = "mt-1.5 w-full rounded-xl border border-slate-200 bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

  return (
    <form onSubmit={submit}>
      <h1 className="text-xl font-bold text-navy">Set a new password</h1>
      {!ready ? (
        <p className="mt-2 text-sm text-slate-500">
          Open this page from the reset link in your email. If you got here directly, request a new link on the{" "}
          <Link href="/forgot-password" className="font-semibold text-brand">forgot password</Link> page.
        </p>
      ) : (
        <>
          <p className="mt-1 text-sm text-slate-500">Enter your new password below.</p>
          <div className="mt-5">
            <label className="text-sm font-semibold text-navy">New password</label>
            <PasswordInput value={pw} onChange={(e) => setPw(e.target.value)} placeholder="At least 6 characters" autoComplete="new-password" className={field} />
          </div>
          {msg && <p className={`mt-3 text-sm ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</p>}
          <button type="submit" disabled={busy} className="btn-primary mt-5 w-full py-2.5 text-sm">
            {busy ? "Updating…" : "Update password"}
          </button>
        </>
      )}
    </form>
  );
}
