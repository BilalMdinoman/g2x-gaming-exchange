"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function updateProfile(input: {
  displayName: string;
  username: string;
  bio: string;
  country: string;
  avatarUrl?: string | null;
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

  const patch: Record<string, string | null> = {
    display_name: displayName,
    username,
    bio: input.bio.trim() || null,
    country: input.country.trim() || null,
  };
  if (input.avatarUrl !== undefined) patch.avatar_url = input.avatarUrl;

  const { error } = await supabase.from("profiles").update(patch).eq("id", user.id);
  if (error) {
    if (error.code === "23505") return { error: "That username is already taken." };
    return { error: "Could not save your profile. Please try again." };
  }
  revalidatePath("/dashboard/settings");
  revalidatePath(`/seller/${user.id}`);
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
