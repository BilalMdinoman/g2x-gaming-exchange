import Link from "next/link";
import { requireSuperAdmin } from "@/lib/roles";
import { getHomepageSettings } from "@/lib/tournaments";
import { createClient } from "@/lib/supabase/server";
import { updateHomepage } from "../tournaments/actions";
import { PhotoUpload } from "@/components/PhotoUpload";
import { Icon } from "@/components/Icon";

/* eslint-disable @typescript-eslint/no-explicit-any */

export const dynamic = "force-dynamic";
export const metadata = { title: "Homepage · Admin" };

const INPUT = "w-full rounded-xl border border-slate-200 bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";
const LABEL = "mb-1.5 block text-sm font-medium text-navy";

const TOGGLES: { name: string; label: string }[] = [
  { name: "show_live", label: "Live competitions" },
  { name: "show_tournaments", label: "Upcoming tournaments" },
  { name: "show_players", label: "Featured players" },
  { name: "show_winners", label: "Recent champions" },
  { name: "show_marketplace", label: "Gaming marketplace" },
  { name: "show_community", label: "Community section" },
];

export default async function AdminHomepagePage({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  await requireSuperAdmin();
  const { ok } = await searchParams;
  const supabase = await createClient();
  const [s, { data: tRows }] = await Promise.all([
    getHomepageSettings(),
    supabase.from("tournaments").select("id, name, status").order("created_at", { ascending: false }),
  ]);
  const tournaments = (tRows as any[]) ?? [];

  return (
    <div className="bg-surface min-h-[70vh]">
      <div className="border-b border-slate-100 bg-white">
        <div className="container-content py-8">
          <Link href="/admin" className="mb-2 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy">
            <Icon name="arrow-right" size={14} className="rotate-180" /> Admin
          </Link>
          <h1 className="text-2xl font-bold text-navy">Homepage</h1>
          <p className="mt-1 text-sm text-slate-500">Control the public homepage content without touching code.</p>
        </div>
      </div>

      <div className="container-content py-8">
        {ok && <div className="mb-5 rounded-xl border border-success/30 bg-success/10 p-3 text-sm text-[#4ade80]">Saved.</div>}

        <form action={updateHomepage} className="space-y-6">
          {/* Hero banner */}
          <section className="card p-6">
            <h2 className="mb-4 font-bold text-navy">Hero banner</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className={LABEL}>Headline (leave blank for default)</label>
                <input name="banner_title" defaultValue={s.banner_title ?? ""} placeholder="Compete. Connect. Trade. Game." className={INPUT} />
              </div>
              <div className="sm:col-span-2">
                <label className={LABEL}>Description</label>
                <textarea name="banner_description" rows={2} defaultValue={s.banner_description ?? ""} className={INPUT} />
              </div>
              <div className="sm:col-span-2">
                <label className={LABEL}>Banner photo (leave empty to keep the G2X banner)</label>
                <PhotoUpload name="banner_image_url" defaultUrl={s.banner_image_url} label="Upload homepage banner" aspect="aspect-[21/9]" />
              </div>
              <div>
                <label className={LABEL}>CTA label</label>
                <input name="banner_cta_label" defaultValue={s.banner_cta_label ?? ""} className={INPUT} />
              </div>
              <div>
                <label className={LABEL}>CTA link</label>
                <input name="banner_cta_href" defaultValue={s.banner_cta_href ?? ""} placeholder="/arena" className={INPUT} />
              </div>
            </div>
          </section>

          {/* Featured tournament */}
          <section className="card p-6">
            <h2 className="mb-4 font-bold text-navy">Featured tournament</h2>
            <select name="featured_tournament_id" defaultValue={s.featured_tournament_id ?? ""} className={`${INPUT} max-w-md`}>
              <option value="">— None —</option>
              {tournaments.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}{t.status === "DRAFT" ? " (draft)" : ""}
                </option>
              ))}
            </select>
          </section>

          {/* Section toggles */}
          <section className="card p-6">
            <h2 className="mb-4 font-bold text-navy">Sections</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {TOGGLES.map((tg) => (
                <label key={tg.name} className="flex items-center gap-2 text-sm text-navy">
                  <input
                    type="checkbox"
                    name={tg.name}
                    defaultChecked={(s as unknown as Record<string, boolean>)[tg.name] ?? true}
                    className="h-4 w-4"
                  />
                  {tg.label}
                </label>
              ))}
            </div>
          </section>

          <div className="flex justify-end">
            <button className="btn-primary px-6 py-2.5">Save homepage</button>
          </div>
        </form>
      </div>
    </div>
  );
}
