import Link from "next/link";
import { requireSuperAdmin } from "@/lib/roles";
import { getAdminTournaments } from "@/lib/adminGaming";
import { EventForm } from "@/components/EventForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "New Event · G2X Admin" };

export default async function NewEventPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireSuperAdmin();
  const { error } = await searchParams;
  const tournaments = await getAdminTournaments();

  return (
    <div className="min-h-[70vh] bg-surface">
      <div className="border-b border-white/10 bg-navy">
        <div className="container-content py-6">
          <Link href="/admin/content/events" className="text-xs font-semibold text-brand-light hover:text-white">← Events</Link>
          <h1 className="mt-2 font-display text-2xl font-bold text-white">New event</h1>
        </div>
      </div>
      <div className="container-content py-8">
        {error && <div className="mb-4 rounded-lg border border-danger/30 bg-danger/10 p-2.5 text-sm text-[#f87171]">{error}</div>}
        <div className="card mx-auto max-w-2xl p-6">
          <EventForm tournaments={tournaments.map((t) => ({ id: t.id, name: t.name }))} />
        </div>
      </div>
    </div>
  );
}
