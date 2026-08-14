"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export type ToastItem = { id: string; title: string; body: string | null; link: string | null };

// ---- Sound: a short two-tone chime via Web Audio (no file to download) ----
let sharedCtx: AudioContext | null = null;
function getCtx(): AudioContext | null {
  try {
    if (!sharedCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      sharedCtx = new Ctx();
    }
    if (sharedCtx.state === "suspended") sharedCtx.resume();
    return sharedCtx;
  } catch {
    return null;
  }
}
function playChime() {
  const ctx = getCtx();
  if (!ctx) return;
  [880, 1175].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    const start = ctx.currentTime + i * 0.15;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.32);
  });
}

/**
 * Reliable notification watcher for the navbar.
 *  - Polls every 12s (and on window focus) so the unread badge is always live.
 *  - When a new notification arrives it plays a chime, shows an on-screen toast
 *    (always works), and a browser/desktop popup if the user allowed it.
 * Polling (rather than realtime) is used because it goes through the logged-in
 * REST session, so row-level security never blocks it.
 */
export function useLiveNotifications(userId: string | null, initialCount: number) {
  const [count, setCount] = useState(initialCount);
  const [toast, setToast] = useState<ToastItem | null>(null);
  const router = useRouter();
  const lastSeenRef = useRef<number>(Date.now());

  useEffect(() => setCount(initialCount), [initialCount]);

  // App icon badge (like WhatsApp/Facebook) — shows the unread number on the
  // installed home-screen icon. Silently ignored on browsers that don't support it.
  useEffect(() => {
    const nav = navigator as Navigator & {
      setAppBadge?: (n?: number) => Promise<void>;
      clearAppBadge?: () => Promise<void>;
    };
    if (count > 0) nav.setAppBadge?.(count).catch(() => {});
    else nav.clearAppBadge?.().catch(() => {});
  }, [count]);

  // auto-hide the toast
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!userId) return;
    const supabase = createClient();
    let cancelled = false;

    // Ask for desktop-notification permission once.
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
    // Unlock audio on the first user interaction (browser autoplay rules).
    const unlock = () => getCtx();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });

    function fire(n: ToastItem) {
      playChime();
      setToast(n);
      if ("Notification" in window && Notification.permission === "granted") {
        try {
          const note = new Notification(n.title, {
            body: n.body ?? undefined,
            icon: "/icon.svg",
            tag: `g2x-${n.id}`,
          });
          note.onclick = () => {
            window.focus();
            router.push(n.link ?? "/dashboard/notifications");
          };
        } catch {
          /* ignore */
        }
      }
    }

    async function refresh(first: boolean) {
      // 1) live unread count for the badge
      const { count: c } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .is("read_at", null);
      if (!cancelled && typeof c === "number") setCount(c);

      // 2) detect brand-new arrivals since we last looked
      const { data } = await supabase
        .from("notifications")
        .select("id, title, body, link, created_at")
        .order("created_at", { ascending: false })
        .limit(15);
      if (cancelled || !data || data.length === 0) return;

      if (first) {
        lastSeenRef.current = new Date(data[0].created_at).getTime();
        return;
      }
      const since = lastSeenRef.current;
      const fresh = data
        .filter((n) => new Date(n.created_at).getTime() > since)
        .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
      if (fresh.length) {
        lastSeenRef.current = new Date(data[0].created_at).getTime();
        fresh.forEach((n) =>
          fire({ id: n.id, title: n.title, body: n.body, link: n.link })
        );
      }
    }

    refresh(true);
    const iv = setInterval(() => {
      if (!document.hidden) refresh(false);
    }, 12000);
    const onFocus = () => refresh(false);
    window.addEventListener("focus", onFocus);

    return () => {
      cancelled = true;
      clearInterval(iv);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [userId, router]);

  return { count, toast, dismissToast: () => setToast(null) };
}
