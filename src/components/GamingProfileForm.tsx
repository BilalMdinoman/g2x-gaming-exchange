"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { updateProfile } from "@/app/dashboard/settings/actions";
import { Icon } from "@/components/Icon";

type Profile = {
  id: string;
  display_name: string | null;
  username: string | null;
  bio: string | null;
  country: string | null;
  city: string | null;
  avatar_url: string | null;
  banner_url: string | null;
  play_style: string | null;
  favourite_team: string | null;
  social_x: string | null;
  social_facebook: string | null;
  social_instagram: string | null;
  social_youtube: string | null;
  social_tiktok: string | null;
  email?: string | null;
};

const PLAY_STYLES = ["Balanced", "Attacking", "Defensive", "Possession", "Counter-Attacking", "High-Press", "Tactical", "Aggressive", "All-Rounder"];
const FAV_SUGGESTIONS = [
  "FC Barcelona", "Real Madrid", "Manchester City", "Manchester United", "Liverpool", "Chelsea", "Arsenal",
  "Bayern Munich", "Paris Saint-Germain", "Juventus", "Inter Milan", "AC Milan", "Brazil", "Argentina",
  "eFootball", "PUBG Mobile", "EA SPORTS FC Mobile", "Call of Duty Mobile", "Free Fire",
];

const input =
  "w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-brand focus:ring-2 focus:ring-brand/15";
const label = "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400";

function Section({ icon, title, desc, children }: { icon: Parameters<typeof Icon>[0]["name"]; title: string; desc?: string; children: React.ReactNode }) {
  return (
    <div className="card p-6">
      <div className="mb-5 flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand/15 text-brand-light">
          <Icon name={icon} size={18} />
        </span>
        <div>
          <h2 className="font-display text-base font-bold text-white">{title}</h2>
          {desc && <p className="mt-0.5 text-sm text-slate-400">{desc}</p>}
        </div>
      </div>
      {children}
    </div>
  );
}

export function GamingProfileForm({
  profile,
  games = [],
  gameIds = [],
  onboarding = false,
}: {
  profile: Profile;
  games?: { slug: string; name: string }[];
  gameIds?: { game_slug: string; in_game_id: string }[];
  onboarding?: boolean;
}) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(profile.display_name ?? "");
  const [username, setUsername] = useState(profile.username ?? "");
  const [bio, setBio] = useState(profile.bio ?? "");
  const [country, setCountry] = useState(profile.country ?? "");
  const [city, setCity] = useState(profile.city ?? "");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile.avatar_url);
  const [bannerUrl, setBannerUrl] = useState<string | null>(profile.banner_url);
  const [playStyle, setPlayStyle] = useState(profile.play_style ?? "");
  const [favouriteTeam, setFavouriteTeam] = useState(profile.favourite_team ?? "");
  const [socialX, setSocialX] = useState(profile.social_x ?? "");
  const [socialFb, setSocialFb] = useState(profile.social_facebook ?? "");
  const [socialIg, setSocialIg] = useState(profile.social_instagram ?? "");
  const [socialYt, setSocialYt] = useState(profile.social_youtube ?? "");
  const [socialTt, setSocialTt] = useState(profile.social_tiktok ?? "");
  const [gid, setGid] = useState<Record<string, string>>(() => {
    const m: Record<string, string> = {};
    gameIds.forEach((g) => { m[g.game_slug] = g.in_game_id; });
    return m;
  });

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);

  async function upload(file: File, prefix: string, set: (u: string) => void, maxMB: number) {
    if (!file.type.startsWith("image/")) { setMsg({ text: "Please choose an image." }); return; }
    if (file.size > maxMB * 1024 * 1024) { setMsg({ text: `Image too large (max ${maxMB}MB).` }); return; }
    setUploading(true);
    setMsg(null);
    try {
      const supabase = createClient();
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
      const path = `${profile.id}/${prefix}-${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("avatars").upload(path, file, { cacheControl: "3600", upsert: false });
      if (error) setMsg({ text: `Upload failed: ${error.message}` });
      else { set(supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl); setMsg({ ok: true, text: "Uploaded. Remember to Save." }); }
    } finally {
      setUploading(false);
    }
  }

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const res = await updateProfile({
      displayName, username, bio, country, city, playStyle, favouriteTeam, avatarUrl, bannerUrl,
      socials: { x: socialX, facebook: socialFb, instagram: socialIg, youtube: socialYt, tiktok: socialTt },
      gameIds: games.map((g) => ({ game_slug: g.slug, in_game_id: gid[g.slug] ?? "" })),
      onboard: onboarding,
    });
    if (res.error) { setSaving(false); setMsg({ text: res.error }); return; }
    if (onboarding) {
      // Onboarding complete → into the dashboard (stay "saving" during nav).
      router.push("/dashboard");
      router.refresh();
      return;
    }
    setSaving(false);
    setMsg({ ok: true, text: "Profile saved." });
    router.refresh();
  }

  const initial = (displayName || "U").charAt(0).toUpperCase();

  return (
    <form onSubmit={onSave} className="space-y-6">
      {/* Identity */}
      <Section icon="users" title="Identity" desc="Your public name, photo and where you're from.">
        {/* banner (bigger preview) + overlapping avatar that is NOT clipped */}
        <div className="relative mb-16">
          <div className="relative h-44 overflow-hidden rounded-xl border border-white/10 bg-navy sm:h-52">
            {bannerUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={bannerUrl} alt="" className="h-full w-full object-cover object-center" />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-brand/25 to-navy text-xs text-slate-500">No banner yet</div>
            )}
            <div className="absolute bottom-2 right-2 flex items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-navy/70 px-2.5 py-1 text-[11px] font-medium text-brand-light underline underline-offset-2 backdrop-blur hover:text-white">
                <Icon name="image" size={13} /> {uploading ? "Uploading…" : "Upload banner"}
                <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) upload(f, "banner", setBannerUrl, 8); }} />
              </label>
              {bannerUrl && <button type="button" onClick={() => setBannerUrl(null)} className="rounded-md bg-navy/70 px-2 py-1 text-[11px] text-danger backdrop-blur hover:underline">Remove</button>}
            </div>
          </div>
          {/* avatar + photo controls overlap the banner's bottom edge */}
          <div className="absolute -bottom-8 left-5 flex items-end gap-3">
            <span className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-gradient-to-b from-brand to-[#1741B6] text-2xl font-bold text-white ring-4 ring-navy">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
              ) : initial}
            </span>
            <div className="flex items-center gap-3 pb-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-brand-light underline underline-offset-4 hover:text-white">
                <Icon name="image" size={13} /> Upload photo
                <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) upload(f, "avatar", setAvatarUrl, 5); }} />
              </label>
              {avatarUrl && <button type="button" onClick={() => setAvatarUrl(null)} className="text-xs text-danger hover:underline">Remove</button>}
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className={label}>Name</label><input value={displayName} onChange={(e) => setDisplayName(e.target.value)} className={input} placeholder="Your name" /></div>
          <div><label className={label}>G2X Username</label><input value={username} onChange={(e) => setUsername(e.target.value)} className={input} placeholder="e.g. dinoman10" /></div>
          <div><label className={label}>Country</label><input value={country} onChange={(e) => setCountry(e.target.value)} className={input} placeholder="e.g. Nigeria" /></div>
          <div><label className={label}>City</label><input value={city} onChange={(e) => setCity(e.target.value)} className={input} placeholder="e.g. Kano" /></div>
          <div className="sm:col-span-2"><label className={label}>Bio</label><textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} maxLength={280} className={input} placeholder="Tell people about you (max 280 characters)." /></div>
        </div>
      </Section>

      {/* Games */}
      <Section icon="gamepad" title="Games" desc="Your in-game username / player ID for each game.">
        {games.length === 0 ? (
          <p className="text-sm text-slate-500">No games configured yet.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {games.map((g) => (
              <div key={g.slug}>
                <label className={label}>{g.name} — Game ID</label>
                <input value={gid[g.slug] ?? ""} onChange={(e) => setGid((m) => ({ ...m, [g.slug]: e.target.value }))} className={input} placeholder={`Your ${g.name} ID`} />
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* Preferences */}
      <Section icon="chart" title="Play & preferences">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={label}>Preferred gaming style</label>
            <select value={playStyle} onChange={(e) => setPlayStyle(e.target.value)} className={input}>
              <option value="">Choose a style…</option>
              {PLAY_STYLES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className={label}>Favourite team / game</label>
            <input list="fav-options" value={favouriteTeam} onChange={(e) => setFavouriteTeam(e.target.value)} className={input} placeholder="Choose or type…" />
            <datalist id="fav-options">
              {FAV_SUGGESTIONS.map((f) => <option key={f} value={f} />)}
            </datalist>
          </div>
        </div>
      </Section>

      {/* Social links */}
      <Section icon="bell" title="Social links" desc="Optional. Shown on your public player profile.">
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className={label}>X (Twitter)</label><input value={socialX} onChange={(e) => setSocialX(e.target.value)} className={input} placeholder="https://x.com/you" /></div>
          <div><label className={label}>Facebook</label><input value={socialFb} onChange={(e) => setSocialFb(e.target.value)} className={input} placeholder="https://facebook.com/you" /></div>
          <div><label className={label}>TikTok</label><input value={socialTt} onChange={(e) => setSocialTt(e.target.value)} className={input} placeholder="https://tiktok.com/@you" /></div>
          <div><label className={label}>YouTube</label><input value={socialYt} onChange={(e) => setSocialYt(e.target.value)} className={input} placeholder="https://youtube.com/@you" /></div>
          <div><label className={label}>Instagram</label><input value={socialIg} onChange={(e) => setSocialIg(e.target.value)} className={input} placeholder="https://instagram.com/you" /></div>
        </div>
      </Section>

      {/* Save bar */}
      <div className="sticky bottom-4 z-10 flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-navy/95 p-3 backdrop-blur">
        <span className={`text-sm ${msg ? (msg.ok ? "text-success" : "text-danger") : "text-slate-500"}`}>
          {msg?.text ?? (onboarding ? "Complete your profile to continue." : "Changes save to your public profile.")}
        </span>
        <button type="submit" disabled={saving || uploading} className="btn-primary shrink-0">
          {saving ? (onboarding ? "Setting up…" : "Saving…") : onboarding ? "Continue" : "Save profile"}
        </button>
      </div>
    </form>
  );
}
