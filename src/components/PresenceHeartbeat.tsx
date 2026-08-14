"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { HEARTBEAT_MS } from "@/lib/presence";

/**
 * Keeps the logged-in user's presence fresh by calling touch_last_seen()
 * on mount, on focus, and on an interval while the tab is visible. This powers
 * the seller "Active now" indicator and the Online Sellers filter.
 * Renders nothing.
 */
export function PresenceHeartbeat() {
  useEffect(() => {
    const supabase = createClient();

    const beat = () => {
      if (document.hidden) return;
      supabase.rpc("touch_last_seen").then(() => {}, () => {});
    };

    beat();
    const iv = setInterval(beat, HEARTBEAT_MS);
    const onFocus = () => beat();
    window.addEventListener("focus", onFocus);

    return () => {
      clearInterval(iv);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  return null;
}
