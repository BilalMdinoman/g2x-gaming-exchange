"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { confirmReceipt, reportProblem } from "@/app/orders/actions";

const PROBLEM_CATEGORIES = [
  "Login information does not work",
  "Account does not match the listing",
  "Unable to access the account",
  "Account issue discovered during handover",
  "Other",
];

export function ConfirmReceiptButtons({ orderId }: { orderId: string }) {
  const [pending, setPending] = useState<"confirm" | "report" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);
  const [category, setCategory] = useState(PROBLEM_CATEGORIES[0]);
  const [details, setDetails] = useState("");
  const router = useRouter();

  async function onConfirm() {
    if (
      !window.confirm(
        "Confirm you received the account and it works? This completes the order."
      )
    )
      return;
    setPending("confirm");
    setError(null);
    const res = await confirmReceipt(orderId);
    setPending(null);
    if (res.error) setError(res.error);
    else router.refresh();
  }

  async function onSubmitReport() {
    if (!details.trim()) {
      setError("Please describe the problem so we can help.");
      return;
    }
    setPending("report");
    setError(null);
    const reason = `${category}: ${details.trim()}`;
    const res = await reportProblem(orderId, reason);
    setPending(null);
    if (res.error) setError(res.error);
    else router.refresh();
  }

  return (
    <div className="mt-4">
      {!reporting ? (
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            onClick={onConfirm}
            disabled={pending !== null}
            className="btn-primary flex-1 py-3"
          >
            {pending === "confirm" ? "Confirming…" : "Confirm received"}
          </button>
          <button
            onClick={() => {
              setReporting(true);
              setError(null);
            }}
            disabled={pending !== null}
            className="btn-secondary flex-1 border-danger/30 py-3 text-danger"
          >
            Report a problem
          </button>
        </div>
      ) : (
        <div className="rounded-xl border border-danger/20 bg-danger/5 p-4">
          <p className="text-sm font-semibold text-navy">Report a problem</p>
          <p className="mt-1 text-xs text-slate-500">
            Tell us what went wrong. This opens a dispute on this order that an
            admin will review.
          </p>
          <label className="mt-3 block text-xs font-medium text-slate-500">
            What is the issue?
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
          >
            {PROBLEM_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            rows={3}
            placeholder="Add details. You can attach screenshots in the dispute thread once it opens."
            className="mt-2 w-full rounded-lg border border-slate-200 bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
          />
          <div className="mt-3 flex gap-2">
            <button
              onClick={onSubmitReport}
              disabled={pending !== null}
              className="btn-primary flex-1 py-2.5 text-sm"
            >
              {pending === "report" ? "Reporting…" : "Submit report"}
            </button>
            <button
              onClick={() => {
                setReporting(false);
                setError(null);
              }}
              disabled={pending !== null}
              className="btn-secondary px-4 py-2.5 text-sm"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}
