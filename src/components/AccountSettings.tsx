"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { updateNotificationPrefs, deleteOwnAccount } from "@/app/dashboard/settings/actions";

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between gap-4 border-b border-white/5 py-3 last:border-b-0">
      <span className="text-sm text-slate-200">{label}</span>
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? "bg-brand" : "bg-white/15"}`}
        aria-pressed={checked}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${checked ? "left-[22px]" : "left-0.5"}`} />
      </button>
    </label>
  );
}

export function NotificationPrefs({ prefs }: { prefs: { tournaments: boolean; marketplace: boolean; announcements: boolean } }) {
  const router = useRouter();
  const [t, setT] = useState(prefs.tournaments);
  const [m, setM] = useState(prefs.marketplace);
  const [a, setA] = useState(prefs.announcements);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);

  async function save() {
    setSaving(true);
    setMsg(null);
    const res = await updateNotificationPrefs({ tournaments: t, marketplace: m, announcements: a });
    setSaving(false);
    if (res.error) setMsg({ text: res.error });
    else { setMsg({ ok: true, text: "Preferences saved." }); router.refresh(); }
  }

  return (
    <div className="card p-6">
      <h2 className="font-semibold text-white">Notification preferences</h2>
      <p className="mt-1 text-sm text-slate-400">Choose what G2X notifies you about.</p>
      <div className="mt-3">
        <Toggle label="Tournaments & matches" checked={t} onChange={setT} />
        <Toggle label="Marketplace (orders, sales)" checked={m} onChange={setM} />
        <Toggle label="Announcements & news" checked={a} onChange={setA} />
      </div>
      {msg && <p className={`mt-3 text-sm ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</p>}
      <button onClick={save} disabled={saving} className="btn-secondary mt-4 px-6 py-2.5">{saving ? "Saving…" : "Save preferences"}</button>
    </div>
  );
}

export function DeleteAccount() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function onDelete() {
    if (!confirm("Permanently delete your G2X account? This cannot be undone.")) return;
    setBusy(true);
    setErr(null);
    const res = await deleteOwnAccount();
    if (res.error) { setErr(res.error); setBusy(false); return; }
    router.push("/");
    router.refresh();
  }

  return (
    <div className="card border-danger/30 p-6">
      <h2 className="font-semibold text-danger">Delete account</h2>
      <p className="mt-1 text-sm text-slate-400">Permanently remove your account and gaming data. This can&apos;t be undone.</p>
      {err && <p className="mt-3 text-sm text-danger">{err}</p>}
      <button onClick={onDelete} disabled={busy} className="mt-4 rounded-lg bg-danger px-6 py-2.5 text-sm font-semibold text-white hover:brightness-110">
        {busy ? "Deleting…" : "Delete my account"}
      </button>
    </div>
  );
}
