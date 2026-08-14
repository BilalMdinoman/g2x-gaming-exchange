"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";
import {
  requestVerification,
  respondVerification,
  completeVerification,
} from "@/app/orders/handover-actions";
import type {
  VerificationKind,
  VerificationRequest,
  VerificationState,
} from "@/lib/verification";

type Role = "buyer" | "seller" | "other";

// Kept local (not imported from the server-only lib) so this client component
// never pulls server code into the browser bundle.
const STATE_LABEL: Record<VerificationState, string> = {
  REQUESTED: "Waiting for seller",
  SELLER_RESPONDED: "Seller responded",
  COMPLETED: "Completed",
};

function latest(reqs: VerificationRequest[], kind: VerificationKind) {
  return reqs.filter((r) => r.kind === kind).at(-1) ?? null;
}

export function HandoverPanel({
  orderId,
  requests,
  role,
}: {
  orderId: string;
  requests: VerificationRequest[];
  role: Role;
}) {
  const login = latest(requests, "LOGIN_CODE");
  const change = latest(requests, "ACCOUNT_CHANGE");
  const loginDone =
    !!login && (login.state === "SELLER_RESPONDED" || login.state === "COMPLETED");

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500">
        eFootball handovers are completed step by step. Ask the seller for each
        verification code right when you need it, and they will respond here.
      </p>

      <Step
        stepNo={1}
        title="Login verification code"
        description="Request this when you are signing in to the purchased account and it asks for a verification code."
        kind="LOGIN_CODE"
        request={login}
        orderId={orderId}
        role={role}
        canRequest
      />

      <Step
        stepNo={2}
        title="Account-change verification"
        description="Request this after you have signed in and are changing the account's email, password or recovery details."
        kind="ACCOUNT_CHANGE"
        request={change}
        orderId={orderId}
        role={role}
        canRequest={loginDone}
        lockedReason="Request and receive the login verification code first."
      />
    </div>
  );
}

function stateBadgeClass(state: VerificationRequest["state"]) {
  if (state === "COMPLETED") return "badge-success";
  if (state === "SELLER_RESPONDED") return "badge-brand";
  return "badge-pending";
}

function Step({
  stepNo,
  title,
  description,
  kind,
  request,
  orderId,
  role,
  canRequest,
  lockedReason,
}: {
  stepNo: number;
  title: string;
  description: string;
  kind: VerificationKind;
  request: VerificationRequest | null;
  orderId: string;
  role: Role;
  canRequest: boolean;
  lockedReason?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [response, setResponse] = useState("");

  const run = (fn: () => Promise<{ error?: string }>) => {
    setError(null);
    startTransition(async () => {
      const res = await fn();
      if (res.error) setError(res.error);
      else router.refresh();
    });
  };

  const isBuyer = role === "buyer";
  const isSeller = role === "seller";

  return (
    <div className="rounded-xl border border-slate-200 bg-surface p-4">
      <div className="flex items-center gap-2">
        <span
          className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
            request?.state === "COMPLETED"
              ? "bg-success text-white"
              : request
              ? "bg-brand text-white"
              : "bg-slate-200 text-slate-500"
          }`}
        >
          {stepNo}
        </span>
        <h3 className="text-sm font-semibold text-navy">{title}</h3>
        {request && (
          <span className={`${stateBadgeClass(request.state)} ml-auto`}>
            {STATE_LABEL[request.state]}
          </span>
        )}
      </div>
      <p className="mt-1.5 text-xs text-slate-500">{description}</p>

      {/* Buyer's note (if provided) */}
      {request?.buyerNote && (
        <p className="mt-3 rounded-lg bg-white/5 p-2.5 text-xs text-slate-500">
          <span className="font-semibold text-navy">Buyer note:</span>{" "}
          {request.buyerNote}
        </p>
      )}

      {/* Seller's response — the actual verification info */}
      {request && request.sellerResponse &&
        (request.state === "SELLER_RESPONDED" || request.state === "COMPLETED") && (
          <div className="mt-3 rounded-lg border border-brand/30 bg-brand/5 p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-brand-light">
              <Icon name="lock" size={13} /> Verification info from seller
            </p>
            <pre className="mt-1.5 whitespace-pre-wrap break-words font-sans text-sm font-semibold text-navy">
              {request.sellerResponse}
            </pre>
          </div>
        )}

      {/* ---------------- Actions ---------------- */}
      <div className="mt-3">
        {/* No request yet */}
        {!request && (
          <>
            {isBuyer && canRequest && (
              <div className="space-y-2">
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Add a note for the seller (optional)"
                  className="w-full rounded-lg border border-slate-200 bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
                />
                <button
                  onClick={() => run(() => requestVerification(orderId, kind, note))}
                  disabled={pending}
                  className="btn-primary w-full py-2.5 text-sm"
                >
                  {pending ? "Sending…" : `Request ${title.toLowerCase()}`}
                </button>
              </div>
            )}
            {isBuyer && !canRequest && (
              <p className="rounded-lg bg-white/5 p-2.5 text-xs text-slate-400">
                {lockedReason ?? "Not available yet."}
              </p>
            )}
            {isSeller && (
              <p className="text-xs text-slate-400">
                The buyer hasn&apos;t requested this yet.
              </p>
            )}
          </>
        )}

        {/* Buyer waiting */}
        {request && isBuyer && request.state === "REQUESTED" && (
          <p className="flex items-center gap-1.5 text-xs text-slate-400">
            <Icon name="bell" size={13} /> Waiting for the seller to respond…
          </p>
        )}

        {/* Buyer got response → mark done */}
        {request && isBuyer && request.state === "SELLER_RESPONDED" && (
          <button
            onClick={() => run(() => completeVerification(request.id, orderId))}
            disabled={pending}
            className="btn-secondary w-full py-2.5 text-sm"
          >
            {pending ? "Saving…" : "Mark this step as done"}
          </button>
        )}

        {/* Buyer completed → can request again if needed */}
        {request && isBuyer && request.state === "COMPLETED" && canRequest && (
          <div className="space-y-2">
            <p className="flex items-center gap-1.5 text-xs text-success">
              <Icon name="check" size={13} /> Completed.
            </p>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Need it again? Add a note (optional)"
              className="w-full rounded-lg border border-slate-200 bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
            />
            <button
              onClick={() => run(() => requestVerification(orderId, kind, note))}
              disabled={pending}
              className="btn-secondary w-full py-2 text-xs"
            >
              {pending ? "Sending…" : "Request again"}
            </button>
          </div>
        )}

        {/* Seller: respond / update while not completed */}
        {request && isSeller && request.state !== "COMPLETED" && (
          <div className="space-y-2">
            <textarea
              value={response}
              onChange={(e) => setResponse(e.target.value)}
              rows={2}
              placeholder="Enter the verification code / info the buyer needs right now"
              className="w-full rounded-lg border border-slate-200 bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
            />
            <button
              onClick={() => {
                if (response.trim().length < 1) {
                  setError("Please enter the verification info.");
                  return;
                }
                run(() => respondVerification(request.id, orderId, response.trim()));
              }}
              disabled={pending}
              className="btn-primary w-full py-2.5 text-sm"
            >
              {pending
                ? "Sending…"
                : request.state === "SELLER_RESPONDED"
                ? "Update response"
                : "Send verification info"}
            </button>
          </div>
        )}

        {request && isSeller && request.state === "COMPLETED" && (
          <p className="flex items-center gap-1.5 text-xs text-success">
            <Icon name="check" size={13} /> The buyer marked this step done.
          </p>
        )}
      </div>

      {error && <p className="mt-2 text-xs text-danger">{error}</p>}
    </div>
  );
}
