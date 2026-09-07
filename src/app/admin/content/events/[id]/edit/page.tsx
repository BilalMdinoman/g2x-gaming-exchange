import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSuperAdmin } from "@/lib/roles";
import { getAdminTournaments } from "@/lib/adminGaming";
import { getEvent } from "@/lib/content";
import { EventForm } from "@/components/EventForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Edit Event · G2X Admin" };

export default async function EditEventPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  await requireSuperAdmin();
  const { id } = await params;
  const { error } = await searchParams;
  const [event, tournaments] = await Promise.all([getEvent(id), getAdminTournaments()]);
  if (!event) notFound();

  return (
    <div className="min-h-[70vh] bg-surface">
      <div className="border-b border-white/10 bg-navy">
        <div className="container-content py-6">
          <Link href="/admin/content/events" className="text-xs font-semibold text-brand-light hover:text-white">← Events</Link>
          <h1 className="mt-2 font-display text-2xl font-bold text-white">Edit event</h1>
        </div>
      </div>
      <div className="container-content py-8">
        {error && <div className="mb-4 rounded-lg border border-danger/30 bg-danger/10 p-2.5 text-sm text-[#f87171]">{error}</div>}
        <div className="card mx-auto max-w-2xl p-6">
          <EventForm initial={event} tournaments={tournaments.map((t) => ({ id: t.id, name: t.name }))} />
        </div>
      </div>
    </div>
  );
}
