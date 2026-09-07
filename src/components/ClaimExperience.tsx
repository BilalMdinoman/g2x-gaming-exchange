"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon, type IconName } from "./Icon";
import { claimPrize, type ClaimState } from "@/app/arena/[id]/claim/actions";
import type { MyPrize, PrizeClaim } from "@/lib/prizes";

type Winner = { name: string; username: string; avatar: string; club: string };

type Props = {
  slug: string;
  tournamentId: string;
  tournamentName: string;
  winner: Winner;
  prize: MyPrize;
  claim: PrizeClaim | null;
};

type Step = "won" | "details" | "confirm" | "submitted" | "payout";
const CLAIM_STEPS = [
  { n: 1, label: "Winner" },
  { n: 2, label: "Details" },
  { n: 3, label: "Confirm" },
];

const BANKS = ["Access Bank", "GTBank", "Zenith Bank", "UBA", "First Bank", "Opay", "Kuda", "Palmpay", "Moniepoint", "Wema Bank", "Fidelity Bank", "Union Bank", "Stanbic IBTC"];

const money = (n: number) => `₦${Number(n || 0).toLocaleString()}`;
function fmtDate(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "" : d.toLocaleString("en-NG", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function TopHeader({ title, onBack }: { title: string; onBack?: () => void }) {
  return (
    <div className="relative mb-5 flex items-center justify-center">
      {onBack && (
        <button onClick={onBack} className="absolute left-0 text-slate-300 hover:text-white">
          <Icon name="arrow-right" size={18} className="rotate-180" />
        </button>
      )}
      <h1 className="text-base font-bold text-white">{title}</h1>
    </div>
  );
}

function Stepper({ current }: { current: number }) {
  return (
    <div className="mb-6 flex items-center">
      {CLAIM_STEPS.map((s, i) => {
        const done = s.n < current;
        const active = s.n === current;
        return (
          <div key={s.n} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center gap-1">
              <span className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${done ? "bg-success text-white" : active ? "bg-brand text-white ring-4 ring-brand/20" : "bg-white/10 text-slate-400"}`}>
                {done ? <Icon name="check" size={15} /> : s.n}
              </span>
              <span className={`text-[11px] font-semibold ${active || done ? "text-white" : "text-slate-500"}`}>{s.label}</span>
            </div>
            {i < CLAIM_STEPS.length - 1 && <span className={`mx-2 mb-4 h-0.5 flex-1 rounded-full ${done ? "bg-success" : "bg-white/10"}`} />}
          </div>
        );
      })}
    </div>
  );
}

function Row({ label, value, tint }: { label: string; value: string; tint?: string }) {
  return (
    <div className="flex items-center justify-between border-b border-white/5 py-2.5 text-sm last:border-b-0">
      <span className="text-slate-400">{label}</span>
      <span className={`font-semibold ${tint ?? "text-white"}`}>{value}</span>
    </div>
  );
}

export function ClaimExperience({ slug, tournamentId, tournamentName, winner, prize, claim }: Props) {
  const router = useRouter();
  const alreadyClaimed = !!claim || prize?.claimStatus === "pending" || prize?.claimStatus === "paid";
  const [step, setStep] = useState<Step>(alreadyClaimed ? "payout" : "won");
  const paid = claim?.status === "paid";
  const [card, setCard] = useState(false);
  const [share, setShare] = useState(false);
  const [form, setForm] = useState({
    account: claim?.accountName ?? winner.name,
    bank: claim?.bankName ?? BANKS[0],
    number: claim?.accountNumber ?? "",
    phone: claim?.phone ?? "",
  });
  const [state, formAction, pending] = useActionState<ClaimState, FormData>(claimPrize, { ok: false });

  const prizeText = money(prize?.amount ?? claim?.amount ?? 0);
  const positionLabel = prize?.label ?? (claim ? `Position ${claim.position}` : "Winner");

  // On successful submit → advance + refresh so the real claim row loads.
  useEffect(() => {
    if (state.ok) {
      setStep("submitted");
      try { localStorage.setItem(`g2x-claimed-${slug}`, "1"); } catch { /* ignore */ }
      router.refresh();
    }
  }, [state.ok, slug, router]);

  // Once a claim exists, stop the winner popup from re-appearing on Home.
  useEffect(() => {
    if (alreadyClaimed) {
      try { localStorage.setItem(`g2x-claimed-${slug}`, "1"); } catch { /* ignore */ }
    }
  }, [alreadyClaimed, slug]);

  const input = "w-full rounded-lg border border-white/10 bg-navy/60 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-brand focus:outline-none";

  const TournamentTag = () => (
    <div className="mb-5 flex items-center justify-between">
      <div>
        <p className="font-display text-lg font-bold text-white">{tournamentName}</p>
        <span className="mt-1 inline-flex items-center gap-1 rounded-md bg-success/15 px-2 py-0.5 text-[11px] font-semibold text-success">
          <Icon name="check" size={11} /> Completed
        </span>
      </div>
      <Icon name="trophy" size={30} className="text-[#F5B301]" />
    </div>
  );

  // ---- Not a prize winner (or tournament not completed) ----
  if (!prize && !claim) {
    return (
      <div className="mx-auto max-w-md px-4 py-10">
        <div className="rounded-2xl border border-white/10 bg-navy/40 p-6 text-center">
          <Icon name="trophy" size={44} className="mx-auto text-slate-600" />
          <h2 className="mt-3 font-display text-xl font-bold text-white">No prize to claim</h2>
          <p className="mt-2 text-sm text-slate-400">
            This prize claim page is only available to a completed tournament&apos;s prize winners. If you placed in the prizes and this looks wrong, contact support.
          </p>
          <Link href={`/arena/${slug}`} className="btn-primary mt-5 inline-flex w-full justify-center">Back to Tournament</Link>
        </div>
      </div>
    );
  }

  const rejected = claim?.status === "rejected";

  return (
    <div className="mx-auto max-w-md px-4 py-6">
      {/* ============ WON ============ */}
      {step === "won" && (
        <div>
          <div className="mb-5 flex items-center justify-between">
            <span className="font-display text-lg font-bold text-white">G2<span className="text-brand-light">X</span></span>
            <div className="flex items-center gap-3">
              <Icon name="bell" size={18} className="text-slate-300" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={winner.avatar} alt="" className="h-7 w-7 rounded-full object-cover ring-1 ring-white/15" />
            </div>
          </div>
          <TournamentTag />
          <div className="relative overflow-hidden rounded-2xl border border-[#F5B301]/30 bg-gradient-to-b from-[#F5B301]/10 to-transparent p-6 text-center">
            <Icon name="trophy" size={56} className="mx-auto text-[#F5B301]" />
            <h2 className="mt-3 font-display text-2xl font-bold text-white">YOU WON!</h2>
            <p className="mt-1 text-sm text-slate-300">Congratulations on your amazing performance</p>
          </div>

          <div className="mt-5 rounded-2xl border border-white/10 bg-navy/40 p-4">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={winner.avatar} alt={winner.name} className="h-12 w-12 rounded-full object-cover ring-1 ring-white/15" />
              <div>
                <p className="flex items-center gap-1 font-semibold text-white">{winner.name} <Icon name="verified" size={14} className="text-brand-light" /></p>
                {winner.club && <p className="text-sm text-slate-500">{winner.club}</p>}
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-white/10 bg-navy/50 p-3">
                <p className="text-[11px] uppercase tracking-wide text-slate-500">Position</p>
                <p className="font-bold text-[#F5B301]">{positionLabel}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-navy/50 p-3">
                <p className="text-[11px] uppercase tracking-wide text-slate-500">Prize Won</p>
                <p className="font-bold text-success">{prizeText}</p>
              </div>
            </div>
          </div>

          <p className="mt-5 text-center text-sm text-slate-400">Your prize is ready to be claimed.<br />Click the button below to claim your prize.</p>
          <button onClick={() => setStep("details")} className="btn-primary mt-4 w-full justify-center">Claim Prize</button>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-slate-500">
            <Icon name="clock" size={12} /> Provide your payout details to receive your prize
          </p>
        </div>
      )}

      {/* ============ DETAILS ============ */}
      {step === "details" && (
        <div>
          <TopHeader title="Claim Prize" onBack={() => setStep("won")} />
          <TournamentTag />
          <Stepper current={2} />
          <h2 className="font-display text-base font-bold text-white">Payout Details</h2>
          <p className="mb-4 text-sm text-slate-400">Please provide your payout information</p>
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-200">Account Name</label>
              <input className={input} value={form.account} onChange={(e) => setForm({ ...form, account: e.target.value })} />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-200">Bank Name</label>
              <select className={input} value={form.bank} onChange={(e) => setForm({ ...form, bank: e.target.value })}>
                {BANKS.map((b) => <option key={b} value={b} className="bg-navy">{b}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-200">Account Number</label>
              <input className={input} value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} inputMode="numeric" placeholder="0123456789" />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-200">Phone Number (For confirmation)</label>
              <input className={input} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} inputMode="tel" placeholder="0800 000 0000" />
            </div>
          </div>
          <div className="mt-5 rounded-2xl border border-brand/25 bg-brand/5 p-4">
            <p className="text-[11px] uppercase tracking-wide text-slate-400">Prize Won</p>
            <p className="font-display text-2xl font-bold text-success">{prizeText}</p>
            <Row label="Tournament" value={tournamentName} />
            <Row label="Position" value={positionLabel} tint="text-[#F5B301]" />
          </div>
          <button
            onClick={() => setStep("confirm")}
            disabled={!form.account.trim() || !form.bank.trim() || !form.number.trim()}
            className="btn-primary mt-5 w-full justify-center disabled:opacity-60"
          >
            Continue
          </button>
        </div>
      )}

      {/* ============ CONFIRM ============ */}
      {step === "confirm" && (
        <div>
          <TopHeader title="Claim Prize" onBack={() => setStep("details")} />
          <TournamentTag />
          <Stepper current={3} />
          <h2 className="font-display text-base font-bold text-white">Confirm Your Details</h2>
          <p className="mb-4 text-sm text-slate-400">Please confirm your payout details</p>
          <div className="rounded-2xl border border-white/10 bg-navy/40 p-4">
            <Row label="Account Name" value={form.account} />
            <Row label="Bank Name" value={form.bank} />
            <Row label="Account Number" value={form.number} />
            <Row label="Phone Number" value={form.phone || "—"} />
            <Row label="Prize Won" value={prizeText} tint="text-success" />
            <Row label="Tournament" value={tournamentName} />
            <Row label="Position" value={positionLabel} tint="text-[#F5B301]" />
          </div>
          <p className="mt-4 flex items-start gap-2 text-xs text-slate-400">
            <Icon name="lock" size={13} className="mt-0.5 shrink-0 text-brand-light" /> Your information is secure and will only be used for prize payout.
          </p>
          {state.error && <p className="mt-3 text-sm text-[#f87171]">{state.error}</p>}
          <form action={formAction}>
            <input type="hidden" name="tournament_id" value={tournamentId} />
            <input type="hidden" name="slug" value={slug} />
            <input type="hidden" name="account_name" value={form.account} />
            <input type="hidden" name="bank_name" value={form.bank} />
            <input type="hidden" name="account_number" value={form.number} />
            <input type="hidden" name="phone" value={form.phone} />
            <button type="submit" disabled={pending} className="btn-primary mt-5 w-full justify-center disabled:opacity-60">
              {pending ? "Submitting…" : "Submit Claim"}
            </button>
          </form>
        </div>
      )}

      {/* ============ SUBMITTED ============ */}
      {step === "submitted" && (
        <div>
          <TopHeader title="Claim Submitted" />
          <div className="mt-6 flex flex-col items-center text-center">
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-success/15 text-success ring-4 ring-success/20">
              <Icon name="check" size={40} />
            </span>
            <h2 className="mt-5 font-display text-2xl font-bold text-white">Claim Submitted!</h2>
            <p className="mt-1 text-sm text-slate-400">Your prize claim has been submitted successfully.</p>
          </div>
          <div className="mt-6 rounded-2xl border border-white/10 bg-navy/40 p-4">
            <p className="mb-3 text-sm font-semibold text-white">What Happens Next?</p>
            <ul className="space-y-2.5">
              {["Our team will verify your details", "Payment will be processed within 3-5 working days", "You will receive a notification once payment is completed"].map((s) => (
                <li key={s} className="flex items-start gap-2 text-sm text-slate-300">
                  <Icon name="check" size={15} className="mt-0.5 shrink-0 text-success" /> {s}
                </li>
              ))}
            </ul>
          </div>
          <button onClick={() => setStep("payout")} className="btn-primary mt-5 w-full justify-center">View Payout Status</button>
          <Link href={`/arena/${slug}`} className="btn-secondary mt-3 flex w-full justify-center">View Tournament</Link>
        </div>
      )}

      {/* ============ PAYOUT ============ */}
      {step === "payout" && (
        <div>
          <TopHeader title="Prize Payout" />
          <TournamentTag />
          <div className="mb-4 flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-300">Payout Status</p>
            {paid ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-success/15 px-2.5 py-1 text-[11px] font-bold text-success"><Icon name="check" size={12} /> Paid</span>
            ) : rejected ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-danger/15 px-2.5 py-1 text-[11px] font-bold text-danger"><Icon name="close" size={12} /> Not approved</span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#F5B301]/15 px-2.5 py-1 text-[11px] font-bold text-[#F5B301]"><Icon name="clock" size={12} /> Pending Payment</span>
            )}
          </div>
          <div className="rounded-2xl border border-white/10 bg-navy/40 p-4">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={winner.avatar} alt={winner.name} className="h-12 w-12 rounded-full object-cover ring-1 ring-white/15" />
              <div className="flex-1">
                <p className="font-semibold text-white">{winner.name}</p>
                <p className="text-sm text-slate-500">@{winner.username}</p>
              </div>
              <span className="rounded-md bg-brand/15 px-2 py-1 text-[11px] font-semibold text-brand-light">{positionLabel}</span>
            </div>
            <div className="mt-4">
              <Row label="Prize Won" value={prizeText} tint="text-success" />
              {paid ? <Row label="Paid On" value={fmtDate(claim?.paidAt ?? null) || "—"} /> : <Row label="Claim Date" value={fmtDate(claim?.createdAt ?? null) || "—"} />}
              {paid && claim?.reference && <Row label="Payment Reference" value={claim.reference} />}
              <Row label="Payout Method" value="Bank Transfer" />
              <Row label="Bank" value={claim?.bankName ?? form.bank} />
              {!paid && <Row label="Account Number" value={claim?.accountNumber ?? form.number} />}
              <Row label="Status" value={paid ? "Payment Completed" : rejected ? "Not Approved" : "Pending Payment"} tint={paid ? "text-success" : rejected ? "text-danger" : "text-[#F5B301]"} />
            </div>
          </div>
          {rejected && claim?.note && (
            <p className="mt-3 flex items-start gap-2 rounded-xl border border-danger/20 bg-danger/5 p-3 text-xs text-slate-300">
              <Icon name="warning" size={13} className="mt-0.5 shrink-0 text-danger" /> {claim.note}
            </p>
          )}
          {!paid && !rejected && (
            <p className="mt-3 flex items-start gap-2 text-xs text-slate-400">
              <Icon name="bell" size={13} className="mt-0.5 shrink-0 text-brand-light" /> You will receive a notification when your payment is completed.
            </p>
          )}
          {paid && (
            <button onClick={() => setCard(true)} className="btn-primary mt-5 w-full justify-center gap-2"><Icon name="medal" size={16} /> View Winner Card</button>
          )}
          <Link href={`/arena/${slug}`} className="btn-secondary mt-3 flex w-full justify-center">View Tournament</Link>
        </div>
      )}

      {/* ============ WINNER CARD MODAL ============ */}
      {card && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black/80 p-4">
          <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
            <div className="relative mb-5 mt-2 flex items-center justify-center">
              <button onClick={() => setCard(false)} className="absolute left-0 text-slate-300"><Icon name="arrow-right" size={18} className="rotate-180" /></button>
              <h2 className="text-base font-bold uppercase tracking-wide text-white">Winner Card</h2>
            </div>
            <WinnerCard winner={winner} tournamentName={tournamentName} prizeText={prizeText} position={prize?.position ?? claim?.position ?? 1} />
            <div className="mt-auto flex gap-3 pb-2 pt-5">
              <button className="btn-secondary flex-1 justify-center gap-2"><Icon name="image" size={16} /> Save Image</button>
              <button onClick={() => setShare(true)} className="btn-primary flex-1 justify-center gap-2"><Icon name="spark" size={16} /> Share Card</button>
            </div>
          </div>
        </div>
      )}

      {/* ============ SHARE SHEET ============ */}
      {share && (
        <div className="fixed inset-0 z-[60] flex items-end bg-black/70" onClick={() => setShare(false)}>
          <div className="w-full rounded-t-3xl border-t border-white/10 bg-navy p-5" onClick={(e) => e.stopPropagation()}>
            <p className="text-center text-sm font-semibold text-white">{tournamentName} Champion</p>
            <p className="mb-4 text-center text-xs text-slate-500">{winner.name} — {prizeText}</p>
            <div className="grid grid-cols-4 gap-4">
              {(["WhatsApp", "Status", "Facebook", "Instagram", "Telegram", "Twitter", "Download", "More"] as const).map((s, i) => {
                const icons: IconName[] = ["chat", "spark", "users", "image", "play", "bell", "arrow-right", "menu"];
                return (
                  <button key={s} className="flex flex-col items-center gap-1.5">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-brand-light"><Icon name={icons[i]} size={20} /></span>
                    <span className="text-[11px] text-slate-400">{s}</span>
                  </button>
                );
              })}
            </div>
            <button onClick={() => setShare(false)} className="btn-secondary mt-5 w-full justify-center">Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}

function WinnerCard({ winner, tournamentName, prizeText, position }: { winner: Winner; tournamentName: string; prizeText: string; position: number }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-brand/30 bg-gradient-to-br from-[#0b1c47] via-navy to-black p-5">
      <div className="flex items-center justify-between">
        <span className="font-display text-lg font-bold tracking-tight text-white">G2<span className="text-brand-light">X</span></span>
        <div className="text-right">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-brand-light">{tournamentName}</p>
          <p className="font-display text-lg font-bold text-white">CHAMPION</p>
        </div>
      </div>
      <div className="mt-4 flex items-center gap-4">
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={winner.avatar} alt={winner.name} className="h-24 w-24 rounded-xl object-cover ring-2 ring-[#F5B301]/60" />
          <span className="absolute -bottom-2 -left-2 flex h-8 w-8 items-center justify-center rounded-full bg-[#F5B301] font-display text-sm font-bold text-black ring-4 ring-navy">{position}</span>
        </div>
        <div>
          <p className="flex items-center gap-1 font-bold text-white">{winner.name} <Icon name="verified" size={14} className="text-brand-light" /></p>
          <p className="text-xs text-slate-400">@{winner.username}</p>
          {winner.club && <p className="mt-0.5 text-xs text-slate-400">{winner.club}</p>}
        </div>
      </div>
      <div className="mt-4 rounded-xl border border-white/10 bg-black/30 p-3">
        <p className="text-[10px] uppercase tracking-widest text-slate-400">Prize Received</p>
        <p className="font-display text-3xl font-bold text-success">{prizeText}</p>
      </div>
      <p className="mt-4 text-center text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Play · Compete · Win — G2X Gaming</p>
    </div>
  );
}
