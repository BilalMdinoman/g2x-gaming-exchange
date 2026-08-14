import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getOrder, getPlatformSettings, signProofUrl, getDelivery } from "@/lib/orders";
import { statusMeta, ORDER_STEPS } from "@/lib/orderStatus";
import { formatNaira } from "@/lib/format";
import { getGame } from "@/lib/data";
import { getDispute } from "@/lib/disputes";
import { isCurrentUserAdmin } from "@/lib/admin";
import { PaymentProofForm } from "@/components/PaymentProofForm";
import { DeliveryForm } from "@/components/DeliveryForm";
import { ConfirmReceiptButtons } from "@/components/ConfirmReceiptButtons";
import { DisputeThread } from "@/components/DisputeThread";
import { AdminDisputeActions } from "@/components/AdminDisputeActions";
import { getOrderReview } from "@/lib/reviews";
import { ReviewForm } from "@/components/ReviewForm";
import { ReviewItem } from "@/components/ReviewList";
import { getVerifications } from "@/lib/verification";
import { HandoverPanel } from "@/components/HandoverPanel";
import { ProtectionTimer } from "@/components/ProtectionTimer";
import { SecureAccountTips } from "@/components/SecureAccountTips";

export const dynamic = "force-dynamic";

export default async function OrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?redirect=/dashboard/orders/${id}`);

  const order = await getOrder(id);
  if (!order) notFound();

  const settings = await getPlatformSettings();
  const meta = statusMeta(order.status);
  const game = getGame(order.listing?.gameSlug ?? "");
  const isBuyer = order.buyerId === user.id;
  const isSeller = order.sellerId === user.id;
  const canPay =
    isBuyer && ["AWAITING_PAYMENT", "PAYMENT_REJECTED"].includes(order.status);
  const currentStep = ORDER_STEPS.indexOf(order.status as (typeof ORDER_STEPS)[number]);
  const delivery = ["ACCOUNT_DELIVERED", "COMPLETED", "DISPUTED", "REFUNDED"].includes(order.status)
    ? await getDelivery(order.id)
    : null;
  const dispute = ["DISPUTED", "REFUNDED"].includes(order.status)
    ? await getDispute(order.id)
    : null;
  const isAdmin = await isCurrentUserAdmin();
  const review = order.status === "COMPLETED" ? await getOrderReview(order.id) : null;

  // Guided handover (eFootball-style) runs while payment is confirmed but the
  // account isn't yet fully in the buyer's hands.
  const inHandover = ["AWAITING_SELLER_DELIVERY", "ACCOUNT_DELIVERED"].includes(order.status);
  const assistedHandover = game?.assistedHandover ?? false;
  const showHandover = assistedHandover && inHandover;
  const verifications = showHandover ? await getVerifications(order.id) : [];
  const handoverRole: "buyer" | "seller" | "other" = isBuyer
    ? "buyer"
    : isSeller
    ? "seller"
    : "other";

  // Buyer protection window (configurable) counts from the delivery event.
  const deliveredEvent = order.events
    ?.filter((e) => e.to_status === "ACCOUNT_DELIVERED")
    .at(-1);
  const protectionHours =
    (settings as { buyer_protection_hours?: number } | null)?.buyer_protection_hours ?? 24;
  const protectionDeadline =
    deliveredEvent
      ? new Date(
          new Date(deliveredEvent.created_at).getTime() + protectionHours * 3600 * 1000
        ).toISOString()
      : null;
  const latestProof = order.proofs?.[0];
  const proofUrl = latestProof?.screenshot_url
    ? await signProofUrl(latestProof.screenshot_url)
    : null;

  return (
    <div className="bg-surface min-h-[70vh]">
      <div className="border-b border-slate-100 bg-white">
        <div className="container-content py-6">
          <Link href="/dashboard/purchases" className="text-sm font-medium text-brand hover:text-brand-light">
            ← My Purchases
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-navy">Order {order.id}</h1>
            <span className={meta.cls}>{meta.label}</span>
          </div>
          {meta.hint && <p className="mt-1 text-sm text-slate-500">{meta.hint}</p>}
        </div>
      </div>

      <div className="container-content grid gap-8 py-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {/* Progress */}
          <div className="card p-5">
            <div className="flex flex-wrap gap-2">
              {ORDER_STEPS.map((s, i) => {
                const done = currentStep >= 0 && i <= currentStep;
                return (
                  <div key={s} className="flex items-center gap-2">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                        done ? "bg-success text-white" : "bg-slate-100 text-slate-400"
                      }`}
                    >
                      {i + 1}
                    </span>
                    <span className={`text-xs ${done ? "text-navy" : "text-slate-400"}`}>
                      {statusMeta(s).label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Payment instructions + proof (buyer, awaiting/rejected) */}
          {canPay && (
            <div className="card p-5">
              <h2 className="font-semibold text-navy">Payment instructions</h2>
              <p className="mt-1 text-sm text-slate-500">
                {settings?.payment_instructions}
              </p>

              <div className="mt-4 grid gap-3 rounded-xl bg-surface p-4 text-sm sm:grid-cols-2">
                <Field label="Bank" value={settings?.bank_name} />
                <Field label="Account name" value={settings?.account_name} />
                <Field label="Account number" value={settings?.account_number} />
                <Field label="Amount to pay" value={formatNaira(order.total)} strong />
                <Field label="Reference or narration" value={order.id} strong />
              </div>

              {!settings?.account_number && (
                <p className="mt-3 rounded-xl bg-pending/10 p-3 text-xs text-[#B45309]">
                  The admin hasn&apos;t set the bank details yet. Add them in Admin → Settings.
                </p>
              )}

              <p className="mt-3 rounded-xl bg-danger/5 p-3 text-xs text-danger">
                Pay only to the account above and always use your reference{" "}
                <b>{order.id}</b>. Never pay anyone outside this page.
              </p>

              <PaymentProofForm orderId={order.id} defaultAmount={order.total} />
            </div>
          )}

          {/* Under review */}
          {order.status === "PAYMENT_UNDER_REVIEW" && (
            <div className="card p-5">
              <h2 className="font-semibold text-navy">Payment under review</h2>
              <p className="mt-1 text-sm text-slate-500">
                Thanks, we&apos;ve received your proof and are verifying the payment.
                You&apos;ll be updated as soon as it&apos;s confirmed.
              </p>
              {latestProof && (
                <div className="mt-4 grid gap-3 rounded-xl bg-surface p-4 text-sm sm:grid-cols-2">
                  <Field label="Reference" value={latestProof.reference} />
                  <Field label="Amount" value={latestProof.amount ? formatNaira(latestProof.amount) : "N/A"} />
                  {proofUrl && (
                    <div className="sm:col-span-2">
                      <a href={proofUrl} target="_blank" rel="noreferrer" className="text-sm font-semibold text-brand hover:text-brand-light">
                        View submitted screenshot →
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Awaiting seller delivery */}
          {order.status === "AWAITING_SELLER_DELIVERY" && (
            <div className="card p-5">
              <h2 className="font-semibold text-navy">Payment confirmed</h2>
              {isSeller ? (
                <>
                  <p className="mt-1 text-sm text-slate-500">
                    Payment has been verified. Deliver the account to the buyer by
                    entering the handover details below.
                  </p>
                  <DeliveryForm orderId={order.id} />
                </>
              ) : (
                <p className="mt-1 text-sm text-slate-500">
                  Your payment is confirmed. The seller has been notified and will
                  deliver the account shortly.
                </p>
              )}
            </div>
          )}

          {/* Guided handover (assisted verification) — eFootball etc. */}
          {showHandover && (
            <div className="card p-5">
              <h2 className="font-semibold text-navy">Guided account handover</h2>
              <div className="mt-3">
                <HandoverPanel
                  orderId={order.id}
                  requests={verifications}
                  role={handoverRole}
                />
              </div>
            </div>
          )}

          {/* Delivered, buyer confirms */}
          {order.status === "ACCOUNT_DELIVERED" && (
            <div className="card p-5">
              <h2 className="font-semibold text-navy">Account delivered</h2>
              {isBuyer ? (
                <>
                  <p className="mt-1 text-sm text-slate-500">
                    The seller has delivered the account. Check the details below,
                    make sure everything works, then confirm.
                  </p>
                  <div className="mt-4 rounded-xl border border-slate-200 bg-surface p-4">
                    <p className="text-xs font-semibold text-slate-500">Handover details (private)</p>
                    <pre className="mt-2 whitespace-pre-wrap break-words font-sans text-sm text-navy">
                      {delivery?.content ?? "N/A"}
                    </pre>
                  </div>
                  {protectionDeadline && (
                    <div className="mt-4">
                      <ProtectionTimer deadline={protectionDeadline} />
                    </div>
                  )}
                  <div className="mt-4">
                    <SecureAccountTips />
                  </div>
                  <ConfirmReceiptButtons orderId={order.id} />
                </>
              ) : (
                <p className="mt-1 text-sm text-slate-500">
                  You&apos;ve delivered the account. Waiting for the buyer to
                  confirm they received it.
                </p>
              )}
            </div>
          )}

          {/* Completed */}
          {order.status === "COMPLETED" && (
            <div className="card p-5">
              <h2 className="font-semibold text-navy">Transaction completed</h2>
              <p className="mt-1 text-sm text-slate-500">
                {isBuyer
                  ? "You confirmed you received the account. Thanks for using G2X!"
                  : "The buyer confirmed receipt. This sale is complete."}
              </p>
              {delivery?.content && (
                <div className="mt-4 rounded-xl border border-slate-200 bg-surface p-4">
                  <p className="text-xs font-semibold text-slate-500">Handover details</p>
                  <pre className="mt-2 whitespace-pre-wrap break-words font-sans text-sm text-navy">
                    {delivery.content}
                  </pre>
                </div>
              )}

              {/* Review: buyer rates the seller after completion */}
              <div className="mt-4">
                {review ? (
                  <>
                    <p className="mb-2 text-xs font-semibold text-slate-500">
                      {isBuyer ? "Your review" : "Buyer's review"}
                    </p>
                    <ReviewItem review={review} />
                  </>
                ) : isBuyer ? (
                  <ReviewForm orderId={order.id} />
                ) : (
                  <p className="text-sm text-slate-500">
                    The buyer hasn&apos;t left a review yet.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Disputed, live resolution thread */}
          {order.status === "DISPUTED" && (
            <div className="card p-5">
              <h2 className="font-semibold text-danger">Dispute open</h2>
              <p className="mt-1 text-sm text-slate-500">
                {isAdmin
                  ? "Review the discussion and order history, then resolve, refund the buyer or release the sale to the seller."
                  : isBuyer
                  ? "You reported a problem with this order. Add any details below. An admin will review and resolve it."
                  : "The buyer reported a problem with this order. Respond below with your side. An admin will review and resolve it."}
              </p>

              {isAdmin && (
                <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 rounded-xl bg-surface p-3 text-sm">
                  <span className="text-slate-500">
                    Buyer: <span className="font-medium text-navy">{order.buyerName ?? "N/A"}</span>
                  </span>
                  <span className="text-slate-500">
                    Seller: <span className="font-medium text-navy">{order.sellerName ?? "N/A"}</span>
                  </span>
                </div>
              )}

              {delivery?.content && (
                <div className="mt-4 rounded-xl border border-slate-200 bg-surface p-4">
                  <p className="text-xs font-semibold text-slate-500">Handover details on record</p>
                  <pre className="mt-2 whitespace-pre-wrap break-words font-sans text-sm text-navy">
                    {delivery.content}
                  </pre>
                </div>
              )}

              <DisputeThread
                orderId={order.id}
                messages={dispute?.messages ?? []}
                viewerId={user.id}
                open
              />

              {isAdmin && (
                <div className="mt-5">
                  <AdminDisputeActions orderId={order.id} />
                </div>
              )}
            </div>
          )}

          {/* Refunded, dispute resolved for the buyer */}
          {order.status === "REFUNDED" && (
            <div className="card p-5">
              <h2 className="font-semibold text-navy">Order refunded</h2>
              <p className="mt-1 text-sm text-slate-500">
                This dispute was resolved in the buyer&apos;s favour and the order
                was refunded.
              </p>
              {dispute?.resolutionNote && (
                <div className="mt-4 rounded-xl bg-surface p-4 text-sm">
                  <p className="text-xs font-semibold text-slate-500">Resolution note</p>
                  <p className="mt-1 text-navy">{dispute.resolutionNote}</p>
                </div>
              )}
              {dispute && dispute.messages.length > 0 && (
                <DisputeThread
                  orderId={order.id}
                  messages={dispute.messages}
                  viewerId={user.id}
                  open={false}
                />
              )}
            </div>
          )}

          {/* History */}
          <div className="card p-5">
            <h2 className="font-semibold text-navy">Order history</h2>
            <ol className="mt-3 space-y-3">
              {order.events?.map((e, i) => (
                <li key={i} className="flex gap-3 text-sm">
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand" />
                  <div>
                    <p className="text-navy">{e.note ?? statusMeta(e.to_status).label}</p>
                    <p className="text-xs text-slate-400">
                      {new Date(e.created_at).toLocaleString()}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* Summary */}
        <aside>
          <div className="card p-5 lg:sticky lg:top-24">
            <h2 className="text-sm font-semibold text-navy">Order summary</h2>
            <div className="mt-3">
              <span className="badge-muted">{game?.name}</span>
              <p className="mt-1 text-sm font-semibold text-navy">
                {order.listing?.title ?? "Listing"}
              </p>
              <Link href={`/listing/${order.listingId}`} className="text-xs text-brand hover:text-brand-light">
                View listing →
              </Link>
            </div>
            <dl className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Account price</dt>
                <dd className="font-medium text-navy">{formatNaira(order.price)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Platform fee</dt>
                <dd className="font-medium text-navy">{formatNaira(order.platformFee)}</dd>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-2 text-base">
                <dt className="font-semibold text-navy">Total</dt>
                <dd className="font-bold text-navy">{formatNaira(order.total)}</dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Field({ label, value, strong }: { label: string; value?: string | null; strong?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className={`mt-0.5 ${strong ? "text-base font-bold text-navy" : "font-medium text-navy"}`}>
        {value ?? "N/A"}
      </dd>
    </div>
  );
}
