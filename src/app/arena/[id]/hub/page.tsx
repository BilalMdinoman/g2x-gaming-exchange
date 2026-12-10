import { notFound, redirect } from "next/navigation";
import { getTournamentById, getMyRegistration } from "@/lib/tournaments";
import { canManageTournament } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { getHubData } from "@/lib/hubData";
import { getUnreadCount } from "@/lib/notifications";
import { TournamentHub } from "@/components/TournamentHub";

export const dynamic = "force-dynamic";
export const metadata = { title: "Tournament — G2X Arena" };

// Private participants-only tournament workspace (spec §10/§33). Access is
// enforced server-side: only a CONFIRMED participant or an admin who manages
// this tournament may enter — everyone else is sent to the public page.
export default async function HubPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTournamentById(id);
  if (!t) notFound();
  const slug = t.slug ?? t.id;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?redirect=/arena/${slug}/hub`);

  const [myReg, canManage] = await Promise.all([getMyRegistration(t.id), canManageTournament(t.id)]);
  const isParticipant = myReg?.status === "confirmed";
  if (!isParticipant && !canManage) {
    // Not approved yet → back to the public tournament page.
    redirect(`/arena/${slug}`);
  }

  const [data, unreadCount] = await Promise.all([getHubData(t, user.id), getUnreadCount().catch(() => 0)]);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto overflow-x-hidden bg-surface">
      <TournamentHub slug={slug} data={data} userId={user.id} unreadCount={unreadCount} />
    </div>
  );
}
