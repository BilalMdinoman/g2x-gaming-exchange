"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveSellingProfile } from "@/app/dashboard/settings/actions";

// Selling profile = the gaming identity (name/username/photo, shown read-only
// here) + a selling-specific bio. Bank details are handled separately by
// PayoutDetailsForm and never shown publicly.
export function SellingProfileForm({
  sellerBio,
  isSeller,
  identity,
}: {
  sellerBio: string | null;
  isSeller: boolean;
  identity: { name: string; username: string; avatarUrl: string | null };
}) {
  const router = useRouter();
  const [bio, setBio] = useState(sellerBio ?? "");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const res = await saveSellingProfile({ sellerBio: bio });
    setSaving(false);
    if (res.error) setMsg({ text: res.error });
    else {
      setMsg({ ok: true, text: isSeller ? "Selling profile saved." : "Selling profile created." });
      router.refresh();
    }
  }

  return (
    <form onSubmit={onSave} className="card p-6">
      <h2 className="font-semibold text-white">{isSeller ? "Selling profile" : "Create selling profile"}</h2>
      <p className="mt-1 text-sm text-slate-400">
        Your selling profile uses your gaming identity. You only add a selling bio here (bank details are below and stay private).
      </p>

      {/* read-only identity from the gaming profile */}
      <div className="mt-4 flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
        <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-brand/20 text-sm font-bold text-brand-light">
          {identity.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={identity.avatarUrl} alt="" className="h-full w-full object-cover" />
          ) : ((identity.name || "U").charAt(0).toUpperCase())}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">{identity.name || "Your name"}</p>
          <p className="truncate text-xs text-slate-500">@{identity.username || "username"} · from your gaming profile</p>
        </div>
      </div>

      <div className="mt-4">
        <label className="text-sm font-semibold text-slate-300">Selling bio</label>
        <textarea
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          rows={3}
          maxLength={300}
          placeholder="Tell buyers about your store, delivery times, what you sell…"
          className="mt-1.5 w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-brand"
        />
      </div>

      {msg && <p className={`mt-3 text-sm ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</p>}
      <button type="submit" disabled={saving} className="btn-primary mt-4 px-6 py-2.5">
        {saving ? "Saving…" : isSeller ? "Save selling profile" : "Create selling profile"}
      </button>
    </form>
  );
}
