"use client";

import { deleteTournament } from "@/app/admin/tournaments/actions";
import { Icon } from "@/components/Icon";

// Confirm-first delete. `full` = labelled danger button (settings danger zone);
// otherwise a compact icon button for the tournament cards.
export function DeleteTournamentButton({
  id,
  name,
  full,
}: {
  id: string;
  name: string;
  full?: boolean;
}) {
  return (
    <form
      action={deleteTournament}
      onSubmit={(e) => {
        const ok = window.confirm(
          `Delete "${name}"?\n\nThis permanently removes the tournament and all of its registrations, fixtures, results and finance records.\n\nThis cannot be undone.`,
        );
        if (!ok) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      {full ? (
        <button className="inline-flex items-center gap-2 rounded-lg border border-danger/40 bg-danger/10 px-4 py-2.5 text-sm font-semibold text-[#f87171] transition hover:bg-danger/20">
          <Icon name="trash" size={15} /> Delete tournament
        </button>
      ) : (
        <button
          title="Delete tournament"
          aria-label="Delete tournament"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-danger/30 bg-danger/5 text-[#f87171] transition hover:border-danger/50 hover:bg-danger/15"
        >
          <Icon name="trash" size={16} />
        </button>
      )}
    </form>
  );
}
