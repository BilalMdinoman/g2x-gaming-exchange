"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import {
  setPlayerSuspended,
  deletePlayer,
  banRegistration,
  reinstateRegistration,
  removeRegistration,
} from "@/app/admin/players/actions";

export type RegMod = {
  id: string;
  tournamentName: string;
  status: string;
};

// All player moderation controls (suspend, delete, per-tournament ban/remove).
// Destructive actions confirm first. Permissions are re-checked in the DB.
export function AdminPlayerControls({
  playerId,
  playerName,
  suspended,
  suspensionReason,
  isSuper,
  regs,
}: {
  playerId: string;
  playerName: string;
  suspended: boolean;
  suspensionReason: string | null;
  isSuper: boolean;
  regs: RegMod[];
}) {
  const [reason, setReason] = useState("");

  return (
    <div className="space-y-6">
      {/* ===== Account status ===== */}
      <div className="card p-5">
        <h2 className="mb-1 font-display text-sm font-semibold uppercase tracking-[0.12em] text-white">Account status</h2>
        <p className="mb-4 text-xs text-slate-500">
          Suspending blocks this player from selling AND joining tournaments.
        </p>

        {suspended ? (
          <div className="space-y-3">
            <div className="rounded-lg border border-danger/30 bg-danger/10 p-3 text-sm text-[#f87171]">
              <p className="font-semibold">Suspended</p>
              {suspensionReason && <p className="mt-0.5 text-xs text-[#f87171]/80">Reason: {suspensionReason}</p>}
            </div>
            <form action={setPlayerSuspended}>
              <input type="hidden" name="player_id" value={playerId} />
              <input type="hidden" name="suspend" value="false" />
              <button className="btn-secondary">Lift suspension</button>
            </form>
          </div>
        ) : (
          <form action={setPlayerSuspended} className="space-y-3">
            <input type="hidden" name="player_id" value={playerId} />
            <input type="hidden" name="suspend" value="true" />
            <textarea
              name="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={2}
              placeholder="Reason (shown to the player when they appeal)"
              className="w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white outline-none placeholder:text-slate-500 focus:border-brand"
            />
            <button
              className="inline-flex items-center gap-2 rounded-lg bg-pending px-4 py-2 text-sm font-semibold text-navy hover:brightness-110"
              onClick={(e) => {
                if (!confirm(`Suspend ${playerName}? They won't be able to sell or join tournaments.`)) e.preventDefault();
              }}
            >
              <Icon name="warning" size={15} /> Suspend player
            </button>
          </form>
        )}
      </div>

      {/* ===== Tournament bans ===== */}
      <div className="card p-5">
        <h2 className="mb-1 font-display text-sm font-semibold uppercase tracking-[0.12em] text-white">Tournament access</h2>
        <p className="mb-4 text-xs text-slate-500">
          Ban blocks this player from re-joining a tournament. Remove deletes their entry.
        </p>
        {regs.length === 0 ? (
          <p className="text-sm text-slate-500">Not registered in any tournament you manage.</p>
        ) : (
          <div className="divide-y divide-white/5">
            {regs.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white">{r.tournamentName}</p>
                  <p className="text-xs text-slate-500">
                    Status: <span className={r.status === "banned" ? "text-danger" : "text-slate-300"}>{r.status}</span>
                  </p>
                </div>
                {r.status === "banned" ? (
                  <form action={reinstateRegistration}>
                    <input type="hidden" name="player_id" value={playerId} />
                    <input type="hidden" name="reg_id" value={r.id} />
                    <button className="rounded-lg border border-success/40 px-3 py-1.5 text-xs font-semibold text-success hover:bg-success/10">
                      Reinstate
                    </button>
                  </form>
                ) : (
                  <form action={banRegistration}>
                    <input type="hidden" name="player_id" value={playerId} />
                    <input type="hidden" name="reg_id" value={r.id} />
                    <button
                      className="rounded-lg border border-pending/40 px-3 py-1.5 text-xs font-semibold text-pending hover:bg-pending/10"
                      onClick={(e) => {
                        if (!confirm(`Ban ${playerName} from ${r.tournamentName}?`)) e.preventDefault();
                      }}
                    >
                      Ban
                    </button>
                  </form>
                )}
                <form action={removeRegistration}>
                  <input type="hidden" name="player_id" value={playerId} />
                  <input type="hidden" name="reg_id" value={r.id} />
                  <button
                    className="rounded-lg border border-danger/40 px-3 py-1.5 text-xs font-semibold text-danger hover:bg-danger/10"
                    onClick={(e) => {
                      if (!confirm(`Remove ${playerName}'s entry from ${r.tournamentName}? This cannot be undone.`)) e.preventDefault();
                    }}
                  >
                    Remove
                  </button>
                </form>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ===== Danger zone (super admin) ===== */}
      {isSuper && (
        <div className="card border-danger/30 p-5">
          <h2 className="mb-1 font-display text-sm font-semibold uppercase tracking-[0.12em] text-danger">Danger zone</h2>
          <p className="mb-4 text-xs text-slate-500">
            Permanently delete this account. Fails if they have marketplace transactions — suspend them instead.
          </p>
          <form action={deletePlayer}>
            <input type="hidden" name="player_id" value={playerId} />
            <button
              className="inline-flex items-center gap-2 rounded-lg bg-danger px-4 py-2 text-sm font-semibold text-white hover:brightness-110"
              onClick={(e) => {
                if (!confirm(`Permanently delete ${playerName}? This cannot be undone.`)) e.preventDefault();
              }}
            >
              <Icon name="trash" size={15} /> Delete user
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
