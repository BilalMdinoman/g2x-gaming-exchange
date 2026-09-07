"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { setAdminRole, addAdminByUsername } from "@/app/admin/admins/actions";
import { Icon } from "@/components/Icon";

// Row actions for an existing admin (super-admin only page). `self` disables
// actions on your own account (the server also blocks self-changes).
export function AdminRowActions({ adminId, isSuper, self }: { adminId: string; isSuper: boolean; self: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(makeAdmin: boolean, makeSuper: boolean) {
    setPending(true);
    setError(null);
    const res = await setAdminRole({ targetId: adminId, makeAdmin, makeSuper });
    setPending(false);
    if (res.error) setError(res.error);
    else router.refresh();
  }

  if (self) {
    return <span className="text-xs text-slate-500">You</span>;
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap justify-end gap-2">
        {isSuper ? (
          <button onClick={() => run(true, false)} disabled={pending} className="btn-secondary px-3 py-1.5 text-xs">Remove super</button>
        ) : (
          <button onClick={() => run(true, true)} disabled={pending} className="btn-secondary px-3 py-1.5 text-xs">Make super</button>
        )}
        <button onClick={() => run(false, false)} disabled={pending} className="rounded-lg border border-danger/40 px-3 py-1.5 text-xs font-semibold text-danger hover:bg-danger/10">
          Revoke
        </button>
      </div>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

// "Add admin by username" form.
export function AddAdminForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [makeSuper, setMakeSuper] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    setOk(null);
    const res = await addAdminByUsername({ username, makeSuper });
    setPending(false);
    if (res.error) setError(res.error);
    else {
      setOk(`@${username.trim().replace(/^@/, "")} is now an admin`);
      setUsername("");
      setMakeSuper(false);
      router.refresh();
    }
  }

  return (
    <form onSubmit={onSubmit} className="card p-5">
      <h2 className="mb-1 font-display text-sm font-semibold uppercase tracking-[0.12em] text-white">Add an Admin</h2>
      <p className="mb-4 text-xs text-slate-400">Promote an existing user to admin by their username. Assign them to specific tournaments from each tournament&apos;s page.</p>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">@</span>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="username"
            className="w-full rounded-lg border border-white/10 bg-navy px-3 py-2.5 pl-7 text-sm text-white outline-none focus:border-brand"
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-300">
          <input type="checkbox" checked={makeSuper} onChange={(e) => setMakeSuper(e.target.checked)} className="h-4 w-4 accent-brand" />
          Super admin
        </label>
        <button type="submit" disabled={pending} className="btn-primary px-4 py-2.5 text-sm">
          <Icon name="shield" size={15} /> {pending ? "Adding…" : "Add admin"}
        </button>
      </div>
      {error && <p className="mt-3 text-xs text-danger">{error}</p>}
      {ok && <p className="mt-3 text-xs text-success">{ok}</p>}
    </form>
  );
}
