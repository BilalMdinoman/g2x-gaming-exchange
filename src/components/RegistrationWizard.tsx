"use client";

import { useState } from "react";
import { registerForTournament } from "@/app/arena/[id]/register/actions";
import { PhotoUpload } from "@/components/PhotoUpload";
import { Icon } from "@/components/Icon";

const INPUT =
  "w-full rounded-xl border border-slate-200 bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";
const LABEL = "mb-1.5 block text-sm font-medium text-white";

export function RegistrationWizard({
  tournamentId,
  tournamentName,
  gameName,
  feeLabel,
  isPaid,
  bank,
  defaults,
}: {
  tournamentId: string;
  tournamentName: string;
  gameName: string;
  feeLabel: string;
  isPaid: boolean;
  bank: { bank_name: string | null; account_name: string | null; account_number: string | null; instructions: string | null };
  defaults: { country: string; state: string; displayName: string };
}) {
  const [step, setStep] = useState(1);
  const [gameUsername, setGameUsername] = useState("");
  const [country, setCountry] = useState(defaults.country);
  const [stateVal, setStateVal] = useState(defaults.state);

  const step1Valid = gameUsername.trim() && country.trim() && stateVal.trim();

  const StepPill = ({ n, label }: { n: number; label: string }) => {
    const active = step === n;
    const done = step > n;
    return (
      <div className="flex items-center gap-2">
        <span
          className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
            done ? "bg-success text-white" : active ? "bg-brand text-white" : "bg-white/10 text-slate-400"
          }`}
        >
          {done ? <Icon name="check" size={14} /> : n}
        </span>
        <span className={`text-sm font-semibold ${active || done ? "text-white" : "text-slate-500"}`}>{label}</span>
      </div>
    );
  };

  return (
    <form action={registerForTournament} className="space-y-6">
      <input type="hidden" name="tournament_id" value={tournamentId} />

      {/* Step indicator */}
      {isPaid && (
        <div className="flex items-center gap-3">
          <StepPill n={1} label="Player info" />
          <span className="h-px flex-1 bg-white/10" />
          <StepPill n={2} label="Payment" />
        </div>
      )}

      {/* STEP 1 — Player information (kept mounted so values still submit) */}
      <div className={step === 1 ? "block" : "hidden"}>
        <div className="card space-y-4 p-6">
          <h2 className="font-bold text-white">Player information</h2>
          <div>
            <label className={LABEL}>In-game username / ID *</label>
            <input
              name="game_username"
              value={gameUsername}
              onChange={(e) => setGameUsername(e.target.value)}
              required
              placeholder={`Your ${gameName} username or ID`}
              className={INPUT}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={LABEL}>Real name (optional)</label>
              <input name="real_name" defaultValue={defaults.displayName} className={INPUT} />
            </div>
            <div>
              <label className={LABEL}>Team / club name (optional)</label>
              <input name="team_name" placeholder="e.g. Kano Warriors" className={INPUT} />
            </div>
            <div>
              <label className={LABEL}>Country *</label>
              <input name="reg_country" value={country} onChange={(e) => setCountry(e.target.value)} required className={INPUT} />
            </div>
            <div>
              <label className={LABEL}>State *</label>
              <input name="reg_state" value={stateVal} onChange={(e) => setStateVal(e.target.value)} required className={INPUT} />
            </div>
          </div>

          <div className="pt-2">
            {isPaid ? (
              <button
                type="button"
                disabled={!step1Valid}
                onClick={() => setStep(2)}
                className="btn-primary w-full py-2.5 text-sm"
              >
                Continue to payment <Icon name="arrow-right" size={16} />
              </button>
            ) : (
              <button type="submit" disabled={!step1Valid} className="btn-primary w-full py-2.5 text-sm">
                Confirm registration
              </button>
            )}
          </div>
        </div>
      </div>

      {/* STEP 2 — Payment (paid tournaments only) */}
      {isPaid && (
        <div className={step === 2 ? "block" : "hidden"}>
          <div className="card space-y-4 p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-white">Payment</h2>
              <span className="text-lg font-extrabold text-white">{feeLabel}</span>
            </div>

            <div className="rounded-xl border border-white/10 bg-navy/40 p-4">
              <p className="text-xs text-slate-400">
                {bank.instructions ??
                  "Transfer the exact entry fee to the account below, then enter your reference and upload the receipt."}
              </p>
              <dl className="mt-3 space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Bank</dt>
                  <dd className="font-medium text-white">{bank.bank_name ?? "—"}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Account name</dt>
                  <dd className="font-medium text-white">{bank.account_name ?? "—"}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Account number</dt>
                  <dd className="font-medium text-white">{bank.account_number ?? "—"}</dd>
                </div>
              </dl>
            </div>

            <div>
              <label className={LABEL}>Transfer reference *</label>
              <input name="payment_reference" required placeholder="The narration you used" className={INPUT} />
            </div>

            <div>
              <label className={LABEL}>Payment receipt (screenshot)</label>
              <PhotoUpload name="receipt_url" label="Upload your receipt" aspect="aspect-[4/3]" />
            </div>

            <p className="text-xs text-slate-500">
              Your place is reserved once an admin verifies your payment. You&apos;ll be notified when approved.
            </p>

            <div className="flex gap-3 pt-2">
              <button type="button" onClick={() => setStep(1)} className="btn-secondary px-6">
                Back
              </button>
              <button type="submit" className="btn-primary flex-1 py-2.5 text-sm">
                Submit registration
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
