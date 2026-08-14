"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";

/**
 * Buyer protection countdown shown on a delivered order. `deadline` is an ISO
 * timestamp (delivery time + the configurable protection window). The buyer can
 * report problems while this is running.
 */
export function ProtectionTimer({ deadline }: { deadline: string }) {
  const end = new Date(deadline).getTime();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), 60 * 1000);
    return () => clearInterval(iv);
  }, []);

  const left = end - now;
  const active = left > 0;
  const hours = Math.floor(left / (60 * 60 * 1000));
  const minutes = Math.floor((left % (60 * 60 * 1000)) / (60 * 1000));

  return (
    <div
      className={`flex items-center gap-2 rounded-xl border p-3 text-sm ${
        active
          ? "border-success/30 bg-success/5 text-success"
          : "border-slate-200 bg-surface text-slate-500"
      }`}
    >
      <Icon name="shield" size={16} />
      {active ? (
        <span>
          <b>Buyer Protection:</b> {hours}h {minutes}m remaining. You can report a
          problem with this order until then.
        </span>
      ) : (
        <span>Your buyer protection window has ended for this order.</span>
      )}
    </div>
  );
}
