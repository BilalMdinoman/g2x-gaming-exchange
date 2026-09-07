"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type SubmitResultState = { ok: boolean; error?: string };

// A participant submits their own match result + evidence (spec §8).
// The match goes to status 'reported' via a SECURITY DEFINER function that
// checks the caller is one of the two players; an admin then confirms it, at
// which point standings update. Returns state so the hub can show success /
// errors inline (React 19 useActionState) instead of losing the modal.
export async function submitMatchResult(
  _prev: SubmitResultState,
  formData: FormData
): Promise<SubmitResultState> {
  const matchId = String(formData.get("match_id") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const home = Number(formData.get("home_score"));
  const away = Number(formData.get("away_score"));
  const evidence = String(formData.get("evidence_url") ?? "") || null;

  if (!matchId) return { ok: false, error: "Match not found" };
  if (isNaN(home) || isNaN(away) || home < 0 || away < 0) {
    return { ok: false, error: "Enter both scores" };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_match_result", {
    p_match_id: matchId,
    p_home: home,
    p_away: away,
    p_evidence: evidence,
  });
  if (error) return { ok: false, error: error.message };

  if (slug) revalidatePath(`/arena/${slug}/hub`);
  return { ok: true };
}
