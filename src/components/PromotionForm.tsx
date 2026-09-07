"use client";

import { PhotoUpload } from "@/components/PhotoUpload";
import { savePromotion } from "@/app/admin/content/promotions/actions";
import type { Promotion } from "@/lib/content";

function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

const field = "w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-brand";

export function PromotionForm({ initial }: { initial?: Promotion | null }) {
  return (
    <form action={savePromotion} className="space-y-5">
      {initial && <input type="hidden" name="id" value={initial.id} />}

      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-400">Title</label>
        <input name="title" required defaultValue={initial?.title ?? ""} placeholder="e.g. Join the G2X Championship" className={field} />
      </div>
      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-400">Description</label>
        <textarea name="description" rows={3} defaultValue={initial?.description ?? ""} className={field} />
      </div>
      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-400">Image / banner (optional)</label>
        <PhotoUpload name="image_url" defaultUrl={initial?.image_url ?? null} aspect="aspect-[21/9]" label="Upload banner" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-400">CTA label (optional)</label>
          <input name="cta_label" defaultValue={initial?.cta_label ?? ""} placeholder="e.g. Register now" className={field} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-400">CTA link (optional)</label>
          <input name="cta_href" defaultValue={initial?.cta_href ?? ""} placeholder="/arena or https://…" className={field} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-400">Start date (optional)</label>
          <input type="datetime-local" name="starts_at" defaultValue={toLocalInput(initial?.starts_at)} className={field} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-400">End date (optional)</label>
          <input type="datetime-local" name="ends_at" defaultValue={toLocalInput(initial?.ends_at)} className={field} />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-400">Display order (optional)</label>
        <input type="number" name="sort_order" defaultValue={initial?.sort_order ?? ""} placeholder="1, 2, 3…" className={`${field} max-w-[160px]`} />
      </div>

      <label className="flex items-center gap-2 text-sm text-slate-300">
        <input type="checkbox" name="is_active" value="true" defaultChecked={initial ? initial.is_active : true} className="h-4 w-4 rounded border-white/20 bg-transparent" />
        Active (visible on the platform)
      </label>

      <div className="border-t border-white/10 pt-4">
        <button className="btn-primary">{initial ? "Save promotion" : "Create promotion"}</button>
      </div>
    </form>
  );
}
