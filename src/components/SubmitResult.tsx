"use client";

import { useActionState, useState } from "react";
import { submitMatchResult, type SubmitResultState } from "@/app/arena/[id]/actions";
import { PhotoUpload } from "@/components/PhotoUpload";
import { Icon } from "@/components/Icon";
import type { MatchRow } from "@/lib/tournaments";

// Participant-facing result submission for one of their own matches (spec §8).
export function SubmitResult({
  match,
  slug,
  currentUserId,
}: {
  match: MatchRow;
  slug: string;
  currentUserId: string;
}) {
  const oppIsHome = match.away_id === currentUserId; // if I'm away, opponent is home
  const meName = (oppIsHome ? match.away?.display_name : match.home?.display_name) ?? "You";
  const oppName = (oppIsHome ? match.home?.display_name : match.away?.display_name) ?? "Opponent";
  const [state, formAction, pending] = useActionState<SubmitResultState, FormData>(
    submitMatchResult,
    { ok: false }
  );
  const reported = match.status === "reported" || state.ok;
  const [open, setOpen] = useState(false);

  return (
    <div className="card p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-slate-500">Matchday {match.round}</p>
          <p className="truncate text-sm font-semibold text-white">
            {match.home?.display_name ?? "You"} <span className="text-slate-500">vs</span> {match.away?.display_name ?? "Opponent"}
          </p>
        </div>
        {reported ? (
          <span className="badge-pending">Awaiting confirmation</span>
        ) : (
          <button onClick={() => setOpen((v) => !v)} className="btn-secondary px-3 py-1.5 text-xs">
            {open ? "Cancel" : "Submit result"}
          </button>
        )}
      </div>

      {open && !reported && (
        <form action={formAction} className="mt-4 space-y-3 border-t border-white/10 pt-4">
          <input type="hidden" name="match_id" value={match.id} />
          <input type="hidden" name="tournament_id" value={match.tournament_id} />
          <input type="hidden" name="slug" value={slug} />
          <div className="flex items-center justify-center gap-3">
            <span className="w-24 truncate text-right text-sm font-semibold text-white">{match.home?.display_name ?? "Home"}</span>
            <input
              type="number"
              name="home_score"
              min={0}
              required
              defaultValue={match.home_score ?? ""}
              className="w-14 rounded-lg border border-slate-200 bg-surface px-2 py-2 text-center text-sm outline-none focus:border-brand"
            />
            <span className="text-xs text-slate-500">-</span>
            <input
              type="number"
              name="away_score"
              min={0}
              required
              defaultValue={match.away_score ?? ""}
              className="w-14 rounded-lg border border-slate-200 bg-surface px-2 py-2 text-center text-sm outline-none focus:border-brand"
            />
            <span className="w-24 truncate text-sm font-semibold text-white">{match.away?.display_name ?? "Away"}</span>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-400">Evidence screenshot (recommended)</label>
            <PhotoUpload name="evidence_url" label="Upload evidence" aspect="aspect-[4/3]" />
          </div>
          <p className="flex items-center gap-1.5 text-xs text-slate-500">
            <Icon name="warning" size={13} /> An admin verifies the result before standings update.
          </p>
          {state.error && <p className="text-xs text-[#f87171]">{state.error}</p>}
          <button type="submit" disabled={pending} className="btn-primary w-full disabled:opacity-60">
            {pending ? "Submitting…" : "Submit result"}
          </button>
        </form>
      )}
    </div>
  );
}
