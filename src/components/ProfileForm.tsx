"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { updateProfile, changePassword } from "@/app/dashboard/settings/actions";
import { Icon } from "@/components/Icon";

type Profile = {
  id: string;
  display_name: string | null;
  username: string | null;
  bio: string | null;
  country: string | null;
  avatar_url: string | null;
  email?: string | null;
};

export function ProfileForm({ profile }: { profile: Profile }) {
  const router = useRouter();

  const [displayName, setDisplayName] = useState(profile.display_name ?? "");
  const [username, setUsername] = useState(profile.username ?? "");
  const [bio, setBio] = useState(profile.bio ?? "");
  const [country, setCountry] = useState(profile.country ?? "");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile.avatar_url);

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);

  const [pw, setPw] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ ok?: boolean; text: string } | null>(null);

  async function onPickAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setMsg({ text: "Please choose an image." });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setMsg({ text: "Image is too large (max 5MB)." });
      return;
    }
    setUploading(true);
    setMsg(null);
    try {
      const supabase = createClient();
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
      const path = `${profile.id}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage
        .from("avatars")
        .upload(path, file, { cacheControl: "3600", upsert: false });
      if (error) {
        setMsg({ text: `Upload failed: ${error.message}` });
      } else {
        setAvatarUrl(supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl);
        setMsg({ ok: true, text: "Photo uploaded. Remember to Save." });
      }
    } finally {
      setUploading(false);
    }
  }

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const res = await updateProfile({ displayName, username, bio, country, avatarUrl });
    setSaving(false);
    if (res.error) setMsg({ text: res.error });
    else {
      setMsg({ ok: true, text: "Profile saved." });
      router.refresh();
    }
  }

  async function onChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwSaving(true);
    setPwMsg(null);
    const res = await changePassword(pw);
    setPwSaving(false);
    if (res.error) setPwMsg({ text: res.error });
    else {
      setPw("");
      setPwMsg({ ok: true, text: "Password updated." });
    }
  }

  const initial = (displayName || "U").charAt(0).toUpperCase();

  return (
    <div className="max-w-2xl space-y-6">
      {/* Profile card */}
      <form onSubmit={onSave} className="card p-6">
        <h2 className="font-semibold text-white">Profile</h2>
        <p className="mt-1 text-sm text-slate-400">
          This is what buyers see when they open your profile from a listing.
        </p>

        {/* Avatar */}
        <div className="mt-5 flex items-center gap-4">
          <span className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-gradient-to-b from-brand to-[#1741B6] text-2xl font-bold text-white ring-1 ring-white/15">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              initial
            )}
          </span>
          <div className="flex flex-col gap-2">
            <label className="btn-secondary cursor-pointer px-4 py-2 text-sm">
              <Icon name="image" size={16} /> {uploading ? "Uploading…" : "Upload photo"}
              <input type="file" accept="image/*" className="hidden" onChange={onPickAvatar} />
            </label>
            {avatarUrl && (
              <button
                type="button"
                onClick={() => setAvatarUrl(null)}
                className="text-left text-xs font-medium text-danger"
              >
                Remove photo
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="Display name">
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className={inputCls}
              placeholder="Your name"
            />
          </Field>
          <Field label="Username (nickname)">
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className={inputCls}
              placeholder="e.g. proseller"
            />
          </Field>
          <Field label="Country">
            <input
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className={inputCls}
              placeholder="e.g. Nigeria"
            />
          </Field>
          <Field label="Email">
            <input
              value={profile.email ?? ""}
              disabled
              className={`${inputCls} opacity-60`}
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Bio">
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={3}
                maxLength={280}
                className={inputCls}
                placeholder="Tell buyers a bit about you (max 280 characters)."
              />
            </Field>
          </div>
        </div>

        {msg && (
          <p className={`mt-4 text-sm ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</p>
        )}
        <button type="submit" disabled={saving || uploading} className="btn-primary mt-5 px-6 py-2.5">
          {saving ? "Saving…" : "Save profile"}
        </button>
      </form>

      {/* Password card */}
      <form onSubmit={onChangePassword} className="card p-6">
        <h2 className="font-semibold text-white">Password</h2>
        <p className="mt-1 text-sm text-slate-400">Set a new password for your account.</p>
        <div className="mt-4 max-w-sm">
          <Field label="New password">
            <input
              type="password"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              className={inputCls}
              placeholder="At least 6 characters"
              autoComplete="new-password"
            />
          </Field>
        </div>
        {pwMsg && (
          <p className={`mt-3 text-sm ${pwMsg.ok ? "text-success" : "text-danger"}`}>{pwMsg.text}</p>
        )}
        <button type="submit" disabled={pwSaving || pw.length < 6} className="btn-secondary mt-4 px-6 py-2.5">
          {pwSaving ? "Updating…" : "Update password"}
        </button>
      </form>
    </div>
  );
}

const inputCls =
  "w-full rounded-xl border border-white/10 bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm font-semibold text-white">{label}</span>
      <div className="mt-1.5">{children}</div>
    </label>
  );
}
