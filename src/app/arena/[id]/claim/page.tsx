import { notFound, redirect } from "next/navigation";
import { getTournamentById } from "@/lib/tournaments";
import { getMyPrize, getMyClaim } from "@/lib/prizes";
import { createClient } from "@/lib/supabase/server";
import { ClaimExperience } from "@/components/ClaimExperience";

export const dynamic = "force-dynamic";
export const metadata = { title: "Claim Prize — G2X Arena" };

// Prize claim + payout flow — shown to a tournament's real prize winners based
// on the final standings + the tournament's prize breakdown (spec §17-19).
export default async function ClaimPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTournamentById(id);
  if (!t) notFound();
  const slug = t.slug ?? t.id;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?redirect=/arena/${slug}/claim`);

  const [prize, claim, { data: profile }, { data: reg }] = await Promise.all([
    getMyPrize(t.id),
    getMyClaim(t.id, user.id),
    supabase.from("profiles").select("display_name, username, avatar_url, country").eq("id", user.id).maybeSingle(),
    supabase.from("tournament_registrations").select("team_name").eq("tournament_id", t.id).eq("player_id", user.id).maybeSingle(),
  ]);

  const winner = {
    name: (profile as { display_name?: string; username?: string } | null)?.display_name
      || (profile as { username?: string } | null)?.username
      || "Champion",
    username: (profile as { username?: string } | null)?.username || "player",
    avatar: (profile as { avatar_url?: string } | null)?.avatar_url || "/brand/g2x-monthly-player.png",
    club: (reg as { team_name?: string } | null)?.team_name
      || (profile as { country?: string } | null)?.country
      || "",
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto overflow-x-hidden bg-surface">
      <ClaimExperience
        slug={slug}
        tournamentId={t.id}
        tournamentName={t.name}
        winner={winner}
        prize={prize}
        claim={claim}
      />
    </div>
  );
}
