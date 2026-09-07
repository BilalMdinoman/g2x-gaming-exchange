import Link from "next/link";
import { requireSuperAdmin } from "@/lib/roles";
import { getAssignableAdmins } from "@/lib/adminGaming";
import { getActiveGames } from "@/lib/tournaments";
import { TournamentForm } from "@/components/TournamentForm";
import { saveTournament, previewTournament, publishTournament } from "../actions";
import { Icon } from "@/components/Icon";

export const dynamic = "force-dynamic";
export const metadata = { title: "Create tournament · Admin" };

export default async function NewTournamentPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requireSuperAdmin();
  const { error } = await searchParams;
  const [admins, games] = await Promise.all([getAssignableAdmins(), getActiveGames()]);

  return (
    <div className="bg-surface min-h-[70vh]">
      <div className="border-b border-slate-100 bg-white">
        <div className="container-content py-8">
          <Link href="/admin/tournaments" className="mb-2 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy">
            <Icon name="arrow-right" size={14} className="rotate-180" /> Tournaments
          </Link>
          <h1 className="heading-title text-3xl text-navy">Create tournament</h1>
          <p className="mt-1 text-sm text-slate-500">
            Configure it once, preview exactly how players will see it, then publish.
          </p>
        </div>
      </div>

      <div className="container-content py-8">
        {error && (
          <div className="mb-6 rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm text-[#f87171]">{error}</div>
        )}
        <TournamentForm
          saveAction={saveTournament}
          previewAction={previewTournament}
          publishAction={publishTournament}
          games={games}
          admins={admins}
          isSuper
        />
      </div>
    </div>
  );
}
