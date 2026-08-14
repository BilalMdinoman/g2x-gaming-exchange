// Seller presence — a seller counts as "online" if their browser has sent a
// heartbeat (touch_last_seen) within this window. Used for the "Active now"
// badge and the "Online Sellers" marketplace filter.

export const ONLINE_WINDOW_MS = 2 * 60 * 1000; // 2 minutes
export const HEARTBEAT_MS = 45 * 1000; // send a heartbeat every 45s

export function isOnline(lastSeenAt: string | null | undefined): boolean {
  if (!lastSeenAt) return false;
  const t = new Date(lastSeenAt).getTime();
  if (Number.isNaN(t)) return false;
  return Date.now() - t < ONLINE_WINDOW_MS;
}
