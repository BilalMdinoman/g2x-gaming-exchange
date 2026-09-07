"use client";

import { useEffect, useState } from "react";

// Live registration countdown (spec §16). The server still enforces the real
// deadline — this is the visible ticker. Renders "Registration Closed" once
// the target time passes.
export function Countdown({
  target,
  className = "",
  closedLabel = "Registration Closed",
}: {
  target: string | number | Date;
  className?: string;
  closedLabel?: string;
}) {
  const targetMs =
    typeof target === "number"
      ? target
      : target instanceof Date
        ? target.getTime()
        : Date.parse(target);

  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const diff = targetMs - now;

  if (isNaN(targetMs)) return null;

  if (diff <= 0) {
    return (
      <span className={`badge-danger ${className}`}>
        {closedLabel}
      </span>
    );
  }

  const d = Math.floor(diff / 86_400_000);
  const h = Math.floor((diff % 86_400_000) / 3_600_000);
  const m = Math.floor((diff % 3_600_000) / 60_000);
  const s = Math.floor((diff % 60_000) / 1000);

  const Unit = ({ v, l }: { v: number; l: string }) => (
    <span className="flex flex-col items-center">
      <span className="min-w-[2.25rem] rounded-lg border border-white/10 bg-navy/70 px-2 py-1 text-center text-lg font-extrabold tabular-nums text-white">
        {String(v).padStart(2, "0")}
      </span>
      <span className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">{l}</span>
    </span>
  );

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <Unit v={d} l="Days" />
      <Unit v={h} l="Hrs" />
      <Unit v={m} l="Mins" />
      <Unit v={s} l="Secs" />
    </div>
  );
}
