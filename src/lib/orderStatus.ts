// Display metadata for order statuses + the happy-path step order.

export const ORDER_STEPS = [
  "AWAITING_PAYMENT",
  "PAYMENT_UNDER_REVIEW",
  "PAYMENT_CONFIRMED",
  "AWAITING_SELLER_DELIVERY",
  "ACCOUNT_DELIVERED",
  "COMPLETED",
] as const;

export const STATUS_META: Record<
  string,
  { label: string; cls: string; hint: string }
> = {
  AWAITING_PAYMENT: {
    label: "Awaiting payment",
    cls: "badge-pending",
    hint: "Make the transfer, then submit your payment proof.",
  },
  PAYMENT_UNDER_REVIEW: {
    label: "Payment under review",
    cls: "badge-pending",
    hint: "We're verifying your payment. This won't take long.",
  },
  PAYMENT_CONFIRMED: {
    label: "Payment confirmed",
    cls: "badge-success",
    hint: "Payment verified. The seller will deliver the account.",
  },
  AWAITING_SELLER_DELIVERY: {
    label: "Awaiting delivery",
    cls: "badge-pending",
    hint: "The seller is preparing to hand over the account.",
  },
  ACCOUNT_DELIVERED: {
    label: "Account delivered",
    cls: "badge-brand",
    hint: "Check the account and confirm you received it.",
  },
  BUYER_REVIEWING: { label: "Buyer reviewing", cls: "badge-brand", hint: "" },
  COMPLETED: {
    label: "Completed",
    cls: "badge-success",
    hint: "This transaction is complete.",
  },
  PAYMENT_REJECTED: {
    label: "Payment rejected",
    cls: "badge-danger",
    hint: "Your payment couldn't be verified. You can submit proof again.",
  },
  PAYMENT_FAILED: { label: "Payment failed", cls: "badge-danger", hint: "" },
  DISPUTED: {
    label: "Disputed",
    cls: "badge-danger",
    hint: "A problem was reported. An admin will review and resolve it.",
  },
  CANCELLED: { label: "Cancelled", cls: "badge-muted", hint: "This order was cancelled." },
  REFUNDED: {
    label: "Refunded",
    cls: "badge-muted",
    hint: "This order was refunded to the buyer.",
  },
};

export function statusMeta(status: string) {
  return STATUS_META[status] ?? { label: status, cls: "badge-muted", hint: "" };
}
