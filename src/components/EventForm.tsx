"use client";

import { useState } from "react";
import { PhotoUpload } from "@/components/PhotoUpload";
import { saveEvent } from "@/app/admin/content/events/actions";
import type { EventItem } from "@/lib/content";

function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

const field = "w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-brand";

export function EventForm({ initial, tournaments }: { initial?: EventItem | null; tournaments: { id: string; name: string }[] }) {
  const [online, setOnline] = useState<boolean>(initial?.is_online ?? true);

  return (
    <form action={saveEvent} className="space-y-5">
      {initial && <input type="hidden" name="id" value={initial.id} />}

      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-400">Event name</label>
        <input name="name" required defaultValue={initial?.name ?? ""} placeholder="e.g. G2X Championship Finals Night" className={field} />
      </div>
      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-400">Description</label>
        <textarea name="description" rows={4} defaultValue={initial?.description ?? ""} className={field} />
      </div>
      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-400">Image / banner (optional)</label>
        <PhotoUpload name="image_url" defaultUrl={initial?.image_url ?? null} aspect="aspect-[16/9]" label="Upload banner" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-400">Date &amp; time</label>
          <input type="datetime-local" name="starts_at" defaultValue={toLocalInput(initial?.starts_at)} className={field} />
        </div>
        <div>
          <label className="mb-2 block text-xs font-semibold text-slate-400">Format</label>
          <div className="flex gap-2">
            <button type="button" onClick={() => setOnline(true)} className={`rounded-lg border px-4 py-2 text-sm font-semibold ${online ? "border-brand bg-brand/15 text-brand-light" : "border-white/10 text-slate-300"}`}>Online</button>
            <button type="button" onClick={() => setOnline(false)} className={`rounded-lg border px-4 py-2 text-sm font-semibold ${!online ? "border-brand bg-brand/15 text-brand-light" : "border-white/10 text-slate-300"}`}>Offline</button>
          </div>
          <input type="hidden" name="is_online" value={String(online)} />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-400">{online ? "Server / region (optional)" : "Location / venue"}</label>
        <input name="location" defaultValue={initial?.location ?? ""} placeholder={online ? "e.g. West Africa" : "e.g. Kano, Nigeria"} className={field} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-400">CTA label (optional)</label>
          <input name="cta_label" defaultValue={initial?.cta_label ?? ""} placeholder="e.g. Learn more" className={field} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-400">CTA link (optional)</label>
          <input name="cta_href" defaultValue={initial?.cta_href ?? ""} placeholder="/arena or https://…" className={field} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-400">Link to a tournament (optional)</label>
          <select name="tournament_id" defaultValue={initial?.tournament_id ?? ""} className={field}>
            <option value="">None</option>
            {tournaments.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-400">Display order (optional)</label>
          <input type="number" name="sort_order" defaultValue={initial?.sort_order ?? ""} placeholder="1, 2, 3…" className={field} />
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm text-slate-300">
        <input type="checkbox" name="is_active" value="true" defaultChecked={initial ? initial.is_active : true} className="h-4 w-4 rounded border-white/20 bg-transparent" />
        Active (visible on the Arena)
      </label>

      <div className="border-t border-white/10 pt-4">
        <button className="btn-primary">{initial ? "Save event" : "Create event"}</button>
      </div>
    </form>
  );
}
