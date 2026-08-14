"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { setUserSuspended } from "@/app/admin/actions";

export function AdminSuspendControls({
  userId,
  suspended,
  reason,
}: {
  userId: string;
  suspended: boolean;
  reason?: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [why, setWhy] = useState(reason ?? "");
  const [error, setError] = useState<string | null>(null);

  async function toggle(next: boolean) {
    setBusy(true);
    setError(null);
    const res = await setUserSuspended({ userId, suspended: next, reason: why });
    setBusy(false);
    if (res.error) setError(res.error);
    else router.refresh();
  }

  return (
    <div className="card border-danger/30 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Admin controls</p>
      {suspended ? (
        <>
          <p className="mt-2 text-sm text-slate-300">
            This account is currently <span className="font-semibold text-danger">suspended</span>.
          </p>
          <button
            onClick={() => toggle(false)}
            disabled={busy}
            className="btn-secondary mt-3 px-4 py-2 text-sm"
          >
            {busy ? "…" : "Lift suspension"}
          </button>
        </>
      ) : (
        <>
          <input
            value={why}
            onChange={(e) => setWhy(e.target.value)}
            placeholder="Reason (shown to nobody, kept for records)"
            className="mt-2 w-full rounded-xl border border-white/10 bg-surface px-3 py-2 text-sm text-white outline-none focus:border-brand"
          />
          <button
            onClick={() => toggle(true)}
            disabled={busy}
            className="mt-3 rounded-xl bg-danger px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#b91c1c] disabled:opacity-50"
          >
            {busy ? "…" : "Suspend this user"}
          </button>
        </>
      )}
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}
