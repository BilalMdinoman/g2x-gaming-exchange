"use client";

import { useState } from "react";
import Link from "next/link";
import { Icon, type IconName } from "./Icon";
import { Countdown } from "./Countdown";
import { PhotoUpload } from "./PhotoUpload";
import { registerForTournament } from "@/app/arena/[id]/register/actions";

export type RegisterData = {
  tournamentId: string;
  slug: string;
  name: string;
  game: string;
  feeLabel: string;
  isPaid: boolean;
  prizeLabel: string;
  playersRegistered: number;
  maxPlayers: number;
  regDeadline: string; // ISO
  regDeadlineLabel: string;
  startsLabel: string;
  location: string;
  dateRange: string;
  bank: { name: string; accountName: string; accountNumber: string; instructions: string | null };
  profile: { displayName: string; username: string; country: string; state: string; avatarUrl: string | null; verified: boolean };
};

const STEPS = [
  { n: 1, title: "Registration", sub: "Fill your details" },
  { n: 2, title: "Payment", sub: "Complete payment" },
  { n: 3, title: "Review", sub: "Confirm details" },
  { n: 4, title: "Submitted", sub: "Pending approval" },
];

const TRUST: { icon: IconName; title: string; sub: string }[] = [
  { icon: "shield", title: "Secure Registration", sub: "Your data is safe with us" },
  { icon: "heart", title: "Fair Play", sub: "We ensure fair competition" },
  { icon: "verified", title: "Verified Tournaments", sub: "All tournaments are official" },
];

function SectionHead({ icon, title, sub }: { icon: IconName; title: string; sub: string }) {
  return (
    <div className="mb-5">
      <h2 className="flex items-center gap-2 font-display text-base font-semibold text-white">
        <Icon name={icon} size={18} className="text-brand-light" /> {title}
      </h2>
      <p className="mt-1 text-sm text-slate-400">{sub}</p>
    </div>
  );
}

function SummaryRow({ icon, label, value, tint }: { icon: IconName; label: string; value: string; tint?: string }) {
  return (
    <div className="flex items-center justify-between border-b border-white/5 py-2.5 text-sm last:border-b-0">
      <span className="flex items-center gap-2 text-slate-400">
        <Icon name={icon} size={14} className="text-slate-500" /> {label}
      </span>
      <span className={`text-right font-semibold ${tint ?? "text-white"}`}>{value}</span>
    </div>
  );
}

export function RegisterExperience({ data }: { data: RegisterData }) {
  const [club, setClub] = useState("");
  const [gameId, setGameId] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [copied, setCopied] = useState(false);

  const canSubmit = club.trim().length > 0 && gameId.trim().length > 0 && confirmed;
  const inputCls =
    "w-full rounded-lg border border-white/10 bg-navy/60 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 transition focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand";

  function copyDetails() {
    navigator.clipboard?.writeText(data.bank.accountNumber.replace(/\s/g, "")).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }

  return (
    <form action={registerForTournament} className="container-content pb-14">
      {/* hidden fields the server action reads (profile data auto-filled — spec §6/§32) */}
      <input type="hidden" name="tournament_id" value={data.tournamentId} />
      <input type="hidden" name="real_name" value={data.profile.displayName} />
      <input type="hidden" name="reg_country" value={data.profile.country} />
      <input type="hidden" name="reg_state" value={data.profile.state} />

      {/* ================= STEPPER ================= */}
      <div className="card mb-6 p-5 sm:p-6">
        <div className="flex items-center">
          {STEPS.map((s, i) => {
            const active = s.n === 1;
            return (
              <div key={s.n} className="flex flex-1 items-center last:flex-none">
                <div className="flex items-center gap-3">
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${active ? "bg-brand text-white ring-4 ring-brand/20" : "bg-white/10 text-slate-400"}`}>{s.n}</span>
                  <div className="hidden sm:block">
                    <p className={`text-sm font-semibold ${active ? "text-white" : "text-slate-400"}`}>{s.title}</p>
                    <p className="text-xs text-slate-500">{s.sub}</p>
                  </div>
                </div>
                {i < STEPS.length - 1 && <span className="mx-3 h-0.5 flex-1 rounded-full bg-white/10" />}
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* ---------------- LEFT: FORM ---------------- */}
        <div className="space-y-6 lg:col-span-2">
          {/* Player Information — from the player's real G2X profile */}
          <div className="card p-5 sm:p-6">
            <SectionHead icon="users" title="Player Information" sub="Your basic information is taken from your G2X profile." />
            <div className="flex flex-wrap items-center gap-4 rounded-xl border border-white/10 bg-navy/40 p-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand/20 font-display text-xl font-bold text-brand-light">
                {data.profile.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={data.profile.avatarUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  data.profile.displayName.charAt(0).toUpperCase()
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 font-semibold text-white">
                  {data.profile.displayName}
                  {data.profile.verified && <Icon name="verified" size={15} className="text-brand-light" />}
                </p>
                <p className="text-sm text-slate-500">@{data.profile.username}</p>
                <span className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-brand/15 px-2 py-0.5 text-[11px] font-semibold text-brand-light">
                  <Icon name="verified" size={11} /> G2X Player
                </span>
              </div>
              <div className="flex gap-8 sm:pr-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Country</p>
                  <p className="text-sm font-semibold text-white">{data.profile.country || "—"}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">State</p>
                  <p className="text-sm font-semibold text-white">{data.profile.state || "—"}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Tournament Information */}
          <div className="card p-5 sm:p-6">
            <SectionHead icon="trophy" title="Tournament Information" sub="You are registering for the following tournament." />
            <div className="grid gap-4 rounded-xl border border-white/10 bg-navy/40 p-4 sm:grid-cols-[auto_1fr_1fr_1fr] sm:items-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-lg bg-gradient-to-br from-brand/30 to-navy font-display text-xs font-bold text-white">G2X</span>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Tournament</p>
                <p className="text-sm font-semibold text-white">{data.name}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Game</p>
                <p className="text-sm font-semibold text-white">{data.game}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Tournament Dates</p>
                <p className="text-sm font-semibold text-white">{data.dateRange}</p>
              </div>
            </div>
          </div>

          {/* Additional Information — the only fields the player provides (spec §6) */}
          <div className="card p-5 sm:p-6">
            <SectionHead icon="tag" title="Additional Information" sub="Please provide the following information to complete your registration." />
            <div className="space-y-5">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-200">Club Name / Team Name *</label>
                <input name="team_name" required className={inputCls} placeholder="e.g. Kano Kings FC" value={club} onChange={(e) => setClub(e.target.value)} />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-200">Game Username / Game ID *</label>
                <input name="game_username" required className={inputCls} placeholder="e.g. KanoKing_10" value={gameId} onChange={(e) => setGameId(e.target.value)} />
                <p className="mt-1.5 text-xs text-slate-500">Your in-game {data.game} username or ID used in the tournament.</p>
              </div>
            </div>
          </div>

          {/* Registration Fee */}
          {data.isPaid && (
            <div className="card p-5 sm:p-6">
              <SectionHead icon="coin" title="Registration Fee" sub="Secure your spot by completing the payment." />
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-navy/40 p-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Entry Fee</p>
                  <p className="font-display text-3xl font-bold text-brand-light">{data.feeLabel}</p>
                </div>
                <div className="text-right">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Registration Closes In</p>
                  <Countdown target={data.regDeadline} />
                </div>
              </div>
            </div>
          )}

          {/* Payment & Receipt */}
          {data.isPaid && (
            <div className="card p-5 sm:p-6">
              <SectionHead icon="card" title="Payment & Receipt" sub="Make payment of the registration fee and upload your receipt." />
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-navy/40 p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Payment Amount</p>
                  <p className="font-display text-xl font-bold text-brand-light">{data.feeLabel}</p>
                  <p className="mt-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Payment Method</p>
                  <p className="text-sm font-semibold text-white">Bank Transfer</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-navy/40 p-4">
                  <p className="mb-2 text-xs text-slate-400">{data.bank.instructions ?? "Make payment to the following account"}</p>
                  <div className="space-y-1.5 text-sm">
                    <div className="flex justify-between"><span className="text-slate-500">Bank</span><span className="font-semibold text-white">{data.bank.name}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Account Name</span><span className="font-semibold text-white">{data.bank.accountName}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Account Number</span><span className="font-semibold text-white">{data.bank.accountNumber}</span></div>
                  </div>
                  <button type="button" onClick={copyDetails} className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-light hover:text-white">
                    <Icon name={copied ? "check" : "tag"} size={13} /> {copied ? "Copied!" : "Copy Details"}
                  </button>
                </div>
              </div>

              <div className="mt-4">
                <label className="mb-1.5 block text-sm font-semibold text-slate-200">Transfer Reference</label>
                <input name="payment_reference" className={inputCls} placeholder="The narration / reference you used" />
              </div>
              <div className="mt-4">
                <label className="mb-1.5 block text-sm font-semibold text-slate-200">Upload Payment Receipt</label>
                <PhotoUpload name="receipt_url" label="Click to upload your payment receipt" aspect="aspect-[16/7]" />
                <p className="mt-1.5 text-xs text-slate-500">PNG or JPG. Your place is reserved once an admin verifies your payment.</p>
              </div>
            </div>
          )}

          {/* Confirm + Submit → real server action */}
          <div className="card p-5 sm:p-6">
            <label className="flex cursor-pointer items-start gap-3">
              <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 rounded border-white/20 bg-navy accent-brand" />
              <span className="text-sm text-slate-300">
                I confirm that {data.isPaid ? <>I have made the payment of <span className="font-semibold text-white">{data.feeLabel}</span> and </> : null}
                all information provided is correct.
              </span>
            </label>
            <button type="submit" disabled={!canSubmit} className="btn-primary mt-4 w-full justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50">
              Submit Registration <Icon name="arrow-right" size={16} />
            </button>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-slate-500">
              <Icon name="lock" size={12} /> {data.isPaid ? "Your registration will be reviewed by the admin. You will be notified once approved." : "Your registration will be submitted for approval. You will be notified once approved."}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-white/10 pt-6 sm:grid-cols-3">
            {TRUST.map((tr) => (
              <div key={tr.title} className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand/15 text-brand-light">
                  <Icon name={tr.icon} size={18} />
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">{tr.title}</p>
                  <p className="text-xs text-slate-500">{tr.sub}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ---------------- RIGHT: SIDEBAR ---------------- */}
        <div className="space-y-6 lg:sticky lg:top-6 lg:self-start">
          <div className="card overflow-hidden">
            <div className="relative flex h-28 items-center justify-center bg-gradient-to-br from-brand/25 to-navy">
              <p className="text-center font-display text-lg font-bold uppercase tracking-wide text-white">
                {data.name}
                <span className="mt-0.5 block text-xs font-medium normal-case text-slate-300">{data.game}</span>
              </p>
            </div>
            <div className="p-5">
              <h2 className="mb-2 font-display text-sm font-semibold uppercase tracking-[0.12em] text-white">Tournament Summary</h2>
              <SummaryRow icon="trophy" label="Tournament" value={data.name} />
              <SummaryRow icon="gamepad" label="Game" value={data.game} />
              <SummaryRow icon="coin" label="Entry Fee" value={data.feeLabel} tint="text-brand-light" />
              <SummaryRow icon="medal" label="Prize Pool" value={data.prizeLabel} tint="text-[#F5B301]" />
              <SummaryRow icon="users" label="Players Registered" value={`${data.playersRegistered} / ${data.maxPlayers}`} />
              <SummaryRow icon="calendar" label="Registration Deadline" value={data.regDeadlineLabel} />
              <SummaryRow icon="calendar" label="Tournament Starts" value={data.startsLabel} />
              <SummaryRow icon="pin" label="Location" value={data.location} />
            </div>
          </div>

          <div className="card border-brand/30 p-5">
            <h2 className="mb-4 flex items-center gap-2 font-display text-sm font-semibold uppercase tracking-[0.12em] text-white">
              <Icon name="check" size={15} className="text-brand-light" /> Registration Process
            </h2>
            <ol className="space-y-3">
              {["Fill in your additional information", data.isPaid ? "Complete the payment" : "Submit your registration", data.isPaid ? "Upload the payment receipt" : "Wait for admin approval", "Get access to the tournament"].map((step, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand/15 text-xs font-bold text-brand-light">{i + 1}</span>
                  <span className="text-sm text-slate-300">{step}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="card p-5">
            <h2 className="font-display text-sm font-semibold text-white">Need Help?</h2>
            <p className="mt-1.5 text-sm text-slate-400">If you have any questions or need assistance with your registration, our support team is here to help.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href="/support" className="btn-secondary flex-1 justify-center gap-2 text-sm"><Icon name="chat" size={15} /> Contact Support</Link>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
