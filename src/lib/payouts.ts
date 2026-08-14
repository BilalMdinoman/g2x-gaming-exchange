import { createClient } from "@/lib/supabase/server";

export type PayoutSummaryRow = {
  sellerId: string;
  displayName: string | null;
  avatarUrl: string | null;
  earned: number;
  paid: number;
  balance: number;
  bankName: string | null;
  accountName: string | null;
  accountNumber: string | null;
};

// Admin: every seller with completed sales + what they're owed + bank details.
export async function getPayoutSummary(): Promise<PayoutSummaryRow[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("payout_summary");
  /* eslint-disable @typescript-eslint/no-explicit-any */
  return (data ?? []).map((r: any) => ({
    sellerId: r.seller_id,
    displayName: r.display_name,
    avatarUrl: r.avatar_url,
    earned: Number(r.earned ?? 0),
    paid: Number(r.paid ?? 0),
    balance: Number(r.balance ?? 0),
    bankName: r.bank_name ?? null,
    accountName: r.account_name ?? null,
    accountNumber: r.account_number ?? null,
  }));
}

// Seller's own saved payout (bank) details.
export async function getMyPayoutDetails() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("payout_details")
    .select("bank_name, account_name, account_number")
    .eq("seller_id", user.id)
    .maybeSingle();
  return data;
}

// Seller: own earned / paid / balance snapshot.
export async function getMyEarnings(): Promise<{
  earned: number;
  paid: number;
  balance: number;
}> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_earnings");
  const row = Array.isArray(data) ? data[0] : data;
  return {
    earned: Number(row?.earned ?? 0),
    paid: Number(row?.paid ?? 0),
    balance: Number(row?.balance ?? 0),
  };
}

// Seller: own payout history.
export async function getMyPayouts() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];
  const { data } = await supabase
    .from("payouts")
    .select("id, amount, reference, proof_url, created_at")
    .eq("seller_id", user.id)
    .order("created_at", { ascending: false });
  return data ?? [];
}

// Admin: platform-wide money summary.
// Earning model: buyer pays total (price + platform_fee); the seller is owed
// `price`, and G2X keeps `platform_fee` as profit. Profit is realised on
// COMPLETED orders and is independent of whether sellers have been paid yet.
export type PlatformRevenue = {
  completedSales: number;
  grossVolume: number;     // total buyers paid on completed orders
  sellerEarnings: number;  // owed to sellers (sum of price)
  platformProfit: number;  // G2X's cut (sum of platform_fee)
  paidOut: number;         // total already sent to sellers
  outstanding: number;     // still owed to sellers
};

export async function getPlatformRevenue(): Promise<PlatformRevenue> {
  const supabase = await createClient();
  const [{ data: completed }, { data: payouts }] = await Promise.all([
    supabase.from("orders").select("price, platform_fee, total").eq("status", "COMPLETED"),
    supabase.from("payouts").select("amount"),
  ]);

  const sum = (rows: any[] | null, key: string) =>
    (rows ?? []).reduce((acc, r) => acc + Number(r[key] ?? 0), 0);

  const sellerEarnings = sum(completed, "price");
  const paidOut = sum(payouts, "amount");
  return {
    completedSales: completed?.length ?? 0,
    grossVolume: sum(completed, "total"),
    sellerEarnings,
    platformProfit: sum(completed, "platform_fee"),
    paidOut,
    outstanding: sellerEarnings - paidOut,
  };
}

// Admin: payouts already recorded for one seller.
export async function getSellerPayouts(sellerId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("payouts")
    .select("id, amount, reference, proof_url, created_at")
    .eq("seller_id", sellerId)
    .order("created_at", { ascending: false });
  return data ?? [];
}
