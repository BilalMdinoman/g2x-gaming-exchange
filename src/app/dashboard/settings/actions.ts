"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/* eslint-disable @typescript-eslint/no-explicit-any */

export async function updateProfile(input: {
  displayName: string;
  username: string;
  bio: string;
  country: string;
  city?: string;
  playStyle?: string;
  favouriteTeam?: string;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  socials?: { x?: string; facebook?: string; instagram?: string; youtube?: string; tiktok?: string };
  gameIds?: { game_slug: string; in_game_id: string }[];
  onboard?: boolean;
}): Promise<{ error?: string; ok?: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Your session expired. Please log in again." };

  const displayName = input.displayName.trim();
  const username = input.username.trim().toLowerCase().replace(/\s+/g, "");
  if (displayName.length < 2) return { error: "Please enter your display name." };
  if (username.length < 3) return { error: "Username must be at least 3 characters." };
  if (!/^[a-z0-9_]+$/.test(username))
    return { error: "Username can only use letters, numbers and underscores." };

  const patch: Record<string, any> = {
    display_name: displayName,
    username,
    bio: input.bio.trim() || null,
    country: input.country.trim() || null,
  };
  if (input.avatarUrl !== undefined) patch.avatar_url = input.avatarUrl;
  if (input.bannerUrl !== undefined) patch.banner_url = input.bannerUrl;
  if (input.onboard) patch.onboarded = true;
  if (input.city !== undefined) patch.city = input.city.trim() || null;
  if (input.playStyle !== undefined) patch.play_style = input.playStyle.trim() || null;
  if (input.favouriteTeam !== undefined) patch.favourite_team = input.favouriteTeam.trim() || null;
  if (input.socials) {
    patch.social_x = input.socials.x?.trim() || null;
    patch.social_facebook = input.socials.facebook?.trim() || null;
    patch.social_instagram = input.socials.instagram?.trim() || null;
    patch.social_youtube = input.socials.youtube?.trim() || null;
    patch.social_tiktok = input.socials.tiktok?.trim() || null;
  }

  const { error } = await supabase.from("profiles").update(patch).eq("id", user.id);
  if (error) {
    if (error.code === "23505") return { error: "That username is already taken." };
    if (/column|does not exist|schema cache/i.test(error.message))
      return { error: "Run migration 0027 first (profile fields missing)." };
    return { error: "Could not save your profile. Please try again." };
  }

  // Per-game identities: upsert non-empty, clear emptied ones.
  if (input.gameIds) {
    for (const g of input.gameIds) {
      const val = g.in_game_id.trim();
      try {
        if (val) {
          await supabase.from("player_game_ids").upsert(
            { player_id: user.id, game_slug: g.game_slug, in_game_id: val, updated_at: new Date().toISOString() },
            { onConflict: "player_id,game_slug" },
          );
        } else {
          await supabase.from("player_game_ids").delete().eq("player_id", user.id).eq("game_slug", g.game_slug);
        }
      } catch { /* table missing pre-0027 — ignore */ }
    }
  }

  revalidatePath("/dashboard/settings");
  revalidatePath(`/seller/${user.id}`);
  revalidatePath(`/players/${user.id}`);
  return { ok: true };
}

// Selling profile = gaming identity + selling-specific bio (bank via payout).
export async function saveSellingProfile(input: { sellerBio: string }): Promise<{ error?: string; ok?: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Your session expired. Please log in again." };

  const { error } = await supabase
    .from("profiles")
    .update({ seller_bio: input.sellerBio.trim() || null, is_seller: true })
    .eq("id", user.id);
  if (error) {
    if (/column|does not exist|schema cache/i.test(error.message)) return { error: "Run migration 0028 first (selling fields missing)." };
    return { error: "Could not save your selling profile." };
  }
  revalidatePath("/dashboard/settings");
  revalidatePath(`/seller/${user.id}`);
  return { ok: true };
}

export async function updateNotificationPrefs(input: {
  tournaments: boolean;
  marketplace: boolean;
  announcements: boolean;
}): Promise<{ error?: string; ok?: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Your session expired. Please log in again." };
  const { error } = await supabase
    .from("profiles")
    .update({ notify_tournaments: input.tournaments, notify_marketplace: input.marketplace, notify_announcements: input.announcements })
    .eq("id", user.id);
  if (error) {
    if (/column|does not exist|schema cache/i.test(error.message)) return { error: "Run migration 0028 first." };
    return { error: "Could not save preferences." };
  }
  revalidatePath("/dashboard/settings");
  return { ok: true };
}

export async function deleteOwnAccount(): Promise<{ error?: string; ok?: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Your session expired. Please log in again." };
  const { error } = await supabase.rpc("delete_own_account");
  if (error) {
    if (/foreign key|violates|constraint/i.test(error.message))
      return { error: "You have marketplace transactions, so your account can't be auto-deleted. Contact support." };
    if (/does not exist|schema cache/i.test(error.message)) return { error: "Run migration 0028 first." };
    return { error: "Could not delete your account." };
  }
  await supabase.auth.signOut();
  return { ok: true };
}

export async function savePayoutDetails(input: {
  bankName: string;
  accountName: string;
  accountNumber: string;
}): Promise<{ error?: string; ok?: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Your session expired. Please log in again." };

  const { error } = await supabase.from("payout_details").upsert({
    seller_id: user.id,
    bank_name: input.bankName.trim() || null,
    account_name: input.accountName.trim() || null,
    account_number: input.accountNumber.trim() || null,
    updated_at: new Date().toISOString(),
  });
  if (error) return { error: "Could not save your payout details." };
  revalidatePath("/dashboard/settings");
  return { ok: true };
}

export async function changePassword(
  newPassword: string
): Promise<{ error?: string; ok?: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Your session expired. Please log in again." };
  if (newPassword.length < 6)
    return { error: "Password must be at least 6 characters." };

  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) return { error: error.message || "Could not update password." };
  return { ok: true };
}
