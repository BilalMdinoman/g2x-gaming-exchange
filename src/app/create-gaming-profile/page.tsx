import { redirect } from "next/navigation";
import { getMyProfile } from "@/lib/queries";
import { getActiveGames } from "@/lib/tournaments";
import { createClient } from "@/lib/supabase/server";
import { Logo } from "@/components/Logo";
import { GamingProfileForm } from "@/components/GamingProfileForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Create your Gaming Profile · G2X" };

/* eslint-disable @typescript-eslint/no-explicit-any */

export default async function CreateGamingProfilePage() {
  const profile: any = await getMyProfile();
  if (!profile) redirect("/login?redirect=/create-gaming-profile");
  if (profile.onboarded === true) redirect("/dashboard");

  const supabase = await createClient();
  const [games] = await Promise.all([getActiveGames().catch(() => [])]);
  let gameIds: { game_slug: string; in_game_id: string }[] = [];
  try {
    const { data } = await supabase.from("player_game_ids").select("game_slug, in_game_id").eq("player_id", profile.id);
    gameIds = ((data as any[]) ?? []).map((g) => ({ game_slug: g.game_slug, in_game_id: g.in_game_id ?? "" }));
  } catch { /* pre-0027 */ }

  return (
    <div className="min-h-screen bg-surface">
      <div className="border-b border-white/10 bg-navy">
        <div className="container-content flex flex-col items-center py-8 text-center">
          <Logo href="/" />
          <h1 className="mt-5 font-display text-2xl font-bold text-white">Create your Gaming Profile</h1>
          <p className="mt-1 max-w-md text-sm text-slate-400">
            One step before you start. This is your identity across G2X — complete it to continue to your dashboard.
          </p>
        </div>
      </div>
      <div className="container-content max-w-3xl py-8">
        <GamingProfileForm
          onboarding
          profile={{
            id: profile.id,
            display_name: profile.display_name,
            username: profile.username,
            bio: profile.bio ?? null,
            country: profile.country,
            city: profile.city ?? null,
            avatar_url: profile.avatar_url,
            banner_url: profile.banner_url ?? null,
            play_style: profile.play_style ?? null,
            favourite_team: profile.favourite_team ?? null,
            social_x: profile.social_x ?? null,
            social_facebook: profile.social_facebook ?? null,
            social_instagram: profile.social_instagram ?? null,
            social_youtube: profile.social_youtube ?? null,
            social_tiktok: profile.social_tiktok ?? null,
            email: profile.email,
          }}
          games={(games as any[]).map((g) => ({ slug: g.slug, name: g.name }))}
          gameIds={gameIds}
        />
      </div>
    </div>
  );
}
