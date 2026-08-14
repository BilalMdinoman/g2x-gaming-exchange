/** Format a number as Nigerian Naira. */
export function formatNaira(amount: number): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Commission used to show buyers the fee breakdown. `percentage` is a fraction
 * (e.g. 0.05 = 5%). The real order fee is always computed server-side from the
 * DB (platform_settings) in create_order(); this just keeps the public display
 * in sync with that same commission.
 */
export type Commission = { percentage: number; flat: number };

/** Fallback only — used before settings load. */
export const DEFAULT_COMMISSION: Commission = { percentage: 0.05, flat: 0 };

/** Build a Commission from a platform_settings row (DB stores percentage as a whole number, e.g. 5). */
export function commissionFromSettings(
  settings?: { commission_percentage?: number | null; commission_flat?: number | null } | null
): Commission {
  if (!settings) return DEFAULT_COMMISSION;
  return {
    percentage: Number(settings.commission_percentage ?? 5) / 100,
    flat: Number(settings.commission_flat ?? 0),
  };
}

export function calcFees(price: number, commission: Commission = DEFAULT_COMMISSION) {
  const fee = Math.round(price * commission.percentage + commission.flat);
  return {
    listingPrice: price,
    platformFee: fee,
    buyerTotal: price + fee,
    sellerReceives: price,
  };
}
