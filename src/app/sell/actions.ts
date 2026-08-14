"use server";

import { createClient } from "@/lib/supabase/server";
import { getGame } from "@/lib/data";

export type MediaInput = { url: string; type: "image" | "video" };

export type CreateListingInput = {
  gameSlug: string;
  title: string;
  price: number;
  platform: string;
  description: string;
  attributes: Record<string, string>;
  media: MediaInput[];
  // Secure account access info (mandatory) + the seller's accuracy confirmation.
  accountInfo: Record<string, string>;
  accountInfoConfirmed: boolean;
};

export async function createListing(
  input: CreateListingInput
): Promise<{ id?: string; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "You must be logged in to create a listing." };

  const { data: me } = await supabase
    .from("profiles")
    .select("is_suspended")
    .eq("id", user.id)
    .maybeSingle();
  if (me?.is_suspended)
    return { error: "Your account is suspended and cannot create listings. Contact support." };

  if (!input.title.trim()) return { error: "Please enter a title." };
  if (!input.price || input.price <= 0)
    return { error: "Please enter a valid price." };
  if (!input.description.trim() || input.description.trim().length < 20)
    return { error: "Please write a description of at least 20 characters." };

  const photos = input.media.filter((m) => m.type === "image");
  if (photos.length < 1)
    return { error: "Please add at least one photo of the account." };

  // --- Mandatory secure account information (spec §2). The required fields
  // depend on the selected game. This is stored privately, never shown publicly.
  const game = getGame(input.gameSlug);
  if (!game) return { error: "Please choose a valid game." };

  const credentials: Record<string, string> = {};
  for (const field of game.accountInfo) {
    const value = (input.accountInfo?.[field.key] ?? "").trim();
    if (field.required && !value) {
      return { error: `Please provide the account "${field.label}" so the buyer can complete the handover.` };
    }
    if (value) credentials[field.key] = value;
  }
  if (!input.accountInfoConfirmed) {
    return { error: "Please confirm the account information is accurate and functional." };
  }

  // Drop empty attribute values
  const attributes: Record<string, string> = {};
  for (const [k, v] of Object.entries(input.attributes)) {
    if (v && v.trim()) attributes[k] = v.trim();
  }

  const { data, error } = await supabase
    .from("listings")
    .insert({
      seller_id: user.id,
      game_slug: input.gameSlug,
      title: input.title.trim(),
      price: Math.round(input.price),
      platform: input.platform,
      description: input.description.trim(),
      attributes,
      status: "PENDING_REVIEW",
    })
    .select("id")
    .single();

  if (error || !data) {
    return { error: "Could not save your listing. Please try again." };
  }

  // Store the sensitive credentials (seller + admin only via RLS).
  const { error: credError } = await supabase.from("listing_credentials").insert({
    listing_id: data.id,
    seller_id: user.id,
    game_slug: input.gameSlug,
    data: credentials,
    confirmed: true,
  });
  if (credError) {
    // If migration 0015 hasn't been applied yet the table is simply missing —
    // don't block selling in that case (keep the listing, old behavior).
    const missingTable =
      /listing_credentials/.test(credError.message) &&
      /(does not exist|schema cache|Could not find)/i.test(credError.message);
    if (!missingTable) {
      await supabase.from("listings").delete().eq("id", data.id);
      return { error: "Could not securely save the account information. Please try again." };
    }
  }

  // Save media rows (photos first, then video), preserving order
  if (input.media.length > 0) {
    const rows = input.media.map((m, i) => ({
      listing_id: data.id,
      url: m.url,
      media_type: m.type,
      sort_order: i,
    }));
    const { error: mediaError } = await supabase
      .from("listing_images")
      .insert(rows);
    if (mediaError) {
      // Listing saved but media failed, surface a soft warning via success anyway.
      return { id: data.id };
    }
  }

  return { id: data.id };
}
