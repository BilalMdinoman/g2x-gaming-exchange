import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { getCurrentRole } from "@/lib/roles";
import { getAdminTournaments } from "@/lib/adminGaming";
import { getAnnouncement } from "@/lib/announcements";
import { AnnouncementForm } from "@/components/AnnouncementForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Edit Announcement · G2X Admin" };

export default async function EditAnnouncementPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const { error } = await searchParams;
  const [announcement, role, tournaments] = await Promise.all([
    getAnnouncement(id),
    getCurrentRole(),
    getAdminTournaments(),
  ]);
  if (!announcement) notFound();

  return (
    <div className="min-h-[70vh] bg-surface">
      <div className="border-b border-white/10 bg-navy">
        <div className="container-content py-6">
          <Link href="/admin/announcements" className="text-xs font-semibold text-brand-light hover:text-white">← Announcements</Link>
          <h1 className="mt-2 font-display text-2xl font-bold text-white">Edit announcement</h1>
        </div>
      </div>
      <div className="container-content py-8">
        {error && <div className="mb-4 rounded-lg border border-danger/30 bg-danger/10 p-2.5 text-sm text-[#f87171]">{error}</div>}
        <div className="card mx-auto max-w-2xl p-6">
          <AnnouncementForm
            initial={announcement}
            tournaments={tournaments.map((t) => ({ id: t.id, name: t.name }))}
            canGlobal={role.isSuperAdmin}
          />
        </div>
      </div>
    </div>
  );
}
