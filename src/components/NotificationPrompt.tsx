"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/Icon";

const DISMISS_KEY = "g2x-notif-prompt-dismissed";

/**
 * Friendly first-visit prompt asking the visitor to allow notifications.
 * Shown to everyone (logged in or not) the first time they open G2X.
 * Browsers only reveal the real permission dialog after a click, so we use
 * this soft banner + an "Enable" button rather than firing it automatically.
 */
export function NotificationPrompt() {
  const [show, setShow] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    // Only ask if the visitor hasn't decided yet and hasn't dismissed us before.
    if (Notification.permission !== "default") return;
    if (localStorage.getItem(DISMISS_KEY)) return;
    const t = setTimeout(() => setShow(true), 1500);
    return () => clearTimeout(t);
  }, []);

  function close() {
    setShow(false);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
  }

  async function enable() {
    try {
      await Notification.requestPermission();
    } catch {
      /* ignore */
    }
    close();
  }

  // The tournament hub is a full-screen app with its own bottom nav — don't
  // overlap it with the global prompt.
  if (pathname?.endsWith("/hub") || pathname?.endsWith("/claim")) return null;
  if (!show) return null;

  return (
    <div className="fixed inset-x-4 bottom-4 z-[110] mx-auto max-w-sm animate-fade-up sm:left-auto sm:right-4 sm:mx-0">
      <div className="flex items-start gap-3 rounded-2xl border border-brand/40 bg-card p-4 shadow-card ring-1 ring-brand/20">
        <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand/15 text-brand-light">
          <Icon name="bell" size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-white">Turn on notifications</p>
          <p className="mt-0.5 text-xs text-slate-400">
            Get alerts for orders, messages and offers — even when G2X is closed.
          </p>
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={enable}
              className="btn-primary px-4 py-1.5 text-xs"
            >
              Enable
            </button>
            <button
              type="button"
              onClick={close}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-white/60 transition hover:text-white"
            >
              Not now
            </button>
          </div>
        </div>
        <button
          type="button"
          aria-label="Dismiss"
          onClick={close}
          className="shrink-0 text-white/40 hover:text-white"
        >
          <Icon name="close" size={16} />
        </button>
      </div>
    </div>
  );
}
