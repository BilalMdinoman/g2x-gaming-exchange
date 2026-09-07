"use client";

import { useState } from "react";
import { PhotoUpload } from "@/components/PhotoUpload";
import { saveAnnouncement } from "@/app/admin/announcements/actions";
import type { Announcement } from "@/lib/announcements";

// ISO -> value for <input type="datetime-local"> (local time, no seconds).
function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AnnouncementForm({
  initial,
  tournaments,
  canGlobal,
}: {
  initial?: Announcement | null;
  tournaments: { id: string; name: string }[];
  canGlobal: boolean;
}) {
  const [scope, setScope] = useState<"global" | "tournament">(
    initial?.scope ?? (canGlobal ? "global" : "tournament"),
  );

  const field = "w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-brand";

  return (
    <form action={saveAnnouncement} className="space-y-5">
      {initial && <input type="hidden" name="id" value={initial.id} />}

      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-400">Title</label>
        <input name="title" required defaultValue={initial?.title ?? ""} placeholder="e.g. G2X Championship registration is open" className={field} />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-400">Message</label>
        <textarea name="body" required rows={5} defaultValue={initial?.body ?? ""} placeholder="Write the announcement…" className={field} />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-400">Image / banner (optional)</label>
        <PhotoUpload name="image_url" defaultUrl={initial?.image_url ?? null} aspect="aspect-[16/9]" label="Upload banner" />
      </div>

      {/* Target / scope */}
      <div>
        <label className="mb-2 block text-xs font-semibold text-slate-400">Target</label>
        <div className="flex flex-wrap gap-2">
          {canGlobal && (
            <button
              type="button"
              onClick={() => setScope("global")}
              className={`rounded-lg border px-4 py-2 text-sm font-semibold ${scope === "global" ? "border-brand bg-brand/15 text-brand-light" : "border-white/10 text-slate-300 hover:border-white/25"}`}
            >
              Global (Arena)
            </button>
          )}
          <button
            type="button"
            onClick={() => setScope("tournament")}
            className={`rounded-lg border px-4 py-2 text-sm font-semibold ${scope === "tournament" ? "border-brand bg-brand/15 text-brand-light" : "border-white/10 text-slate-300 hover:border-white/25"}`}
          >
            Tournament
          </button>
        </div>
        <input type="hidden" name="scope" value={scope} />
      </div>

      {scope === "tournament" && (
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-400">Tournament</label>
          <select name="tournament_id" defaultValue={initial?.tournament_id ?? ""} className={field}>
            <option value="">Select a tournament…</option>
            {tournaments.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
          {tournaments.length === 0 && <p className="mt-1 text-xs text-pending">You have no tournaments to post to.</p>}
        </div>
      )}

      {/* Schedule */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-400">Publish date/time (optional)</label>
          <input type="datetime-local" name="publish_at" defaultValue={toLocalInput(initial?.publish_at)} className={field} />
          <p className="mt-1 text-[11px] text-slate-500">Empty = now. A future time schedules it.</p>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-400">Expiry date/time (optional)</label>
          <input type="datetime-local" name="expire_at" defaultValue={toLocalInput(initial?.expire_at)} className={field} />
          <p className="mt-1 text-[11px] text-slate-500">Empty = never expires.</p>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-3 border-t border-white/10 pt-4">
        <button name="status" value="published" className="btn-primary">
          {initial ? "Save & publish" : "Publish / Schedule"}
        </button>
        <button name="status" value="draft" className="btn-secondary">
          Save draft
        </button>
      </div>
    </form>
  );
}
