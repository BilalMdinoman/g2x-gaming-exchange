"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { requestAccountReview } from "@/app/support/chat-actions";

export function SuspensionBanner({ reason }: { reason?: string | null }) {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onRequest() {
    setBusy(true);
    setError(null);
    const res = await requestAccountReview();
    setBusy(false);
    if (res.error) setError(res.error);
    else setSent(true);
  }

  return (
    <div className="rounded-2xl border border-danger/30 bg-danger/10 p-5">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 text-danger">
          <Icon name="warning" size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold text-danger">Your account is suspended</h2>
          <p className="mt-1 text-sm text-slate-300">
            {reason ? `Reason: ${reason}. ` : ""}
            While suspended, your listings are hidden and you cannot buy or sell.
            If you believe this is a mistake, you can request a review.
          </p>

          {sent ? (
            <p className="mt-3 rounded-xl bg-success/10 p-3 text-sm text-success">
              Your review request was sent. Open the support chat (bottom right) to
              explain what happened and attach any photos. An admin will reply there.
            </p>
          ) : (
            <>
              <button
                onClick={onRequest}
                disabled={busy}
                className="btn-primary mt-3 px-5 py-2.5 text-sm"
              >
                {busy ? "Sending…" : "Request a review"}
              </button>
              {error && <p className="mt-2 text-sm text-danger">{error}</p>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
