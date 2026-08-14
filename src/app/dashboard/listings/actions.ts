"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

async function ownedListing(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, listing: null };
  const { data: listing } = await supabase
    .from("listings")
    .select("id, seller_id, status")
    .eq("id", id)
    .maybeSingle();
  return { supabase, user, listing };
}

export async function updateListing(input: {
  id: string;
  title: string;
  price: number;
  platform: string;
  description: string;
  attributes: Record<string, string>;
}): Promise<{ error?: string; ok?: boolean }> {
  const { supabase, user, listing } = await ownedListing(input.id);
  if (!user) return { error: "Please log in again." };
  if (!listing || listing.seller_id !== user.id) return { error: "Listing not found." };
  if (listing.status === "SOLD")
    return { error: "This account is sold and can no longer be edited." };
  if (!input.title.trim()) return { error: "Please enter a title." };
  if (!input.price || input.price <= 0) return { error: "Please enter a valid price." };
  if (input.description.trim().length < 20)
    return { error: "Description must be at least 20 characters." };

  const attributes: Record<string, string> = {};
  for (const [k, v] of Object.entries(input.attributes)) {
    if (v && v.trim()) attributes[k] = v.trim();
  }

  // A rejected listing goes back to review after edits; others keep their status.
  const nextStatus = listing.status === "REJECTED" ? "PENDING_REVIEW" : listing.status;

  const { error } = await supabase
    .from("listings")
    .update({
      title: input.title.trim(),
      price: Math.round(input.price),
      platform: input.platform,
      description: input.description.trim(),
      attributes,
      status: nextStatus,
    })
    .eq("id", input.id);
  if (error) return { error: "Could not save your changes." };

  revalidatePath("/dashboard/listings");
  revalidatePath(`/listing/${input.id}`);
  return { ok: true };
}

export async function deleteListing(id: string): Promise<{ error?: string; ok?: boolean }> {
  const { supabase, user, listing } = await ownedListing(id);
  if (!user) return { error: "Please log in again." };
  if (!listing || listing.seller_id !== user.id) return { error: "Listing not found." };
  if (listing.status === "SOLD")
    return { error: "A sold account stays on your record and can't be deleted." };

  // Soft delete — keeps history intact, removes it from the marketplace.
  const { error } = await supabase
    .from("listings")
    .update({ status: "REMOVED" })
    .eq("id", id);
  if (error) return { error: "Could not delete this listing." };

  revalidatePath("/dashboard/listings");
  return { ok: true };
}
