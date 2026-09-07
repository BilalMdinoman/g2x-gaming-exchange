import type { MoneyPoint, Slice } from "@/lib/adminGaming";

// Compact ₦ for chart axes (e.g. ₦1.2M, ₦45k).
function compact(n: number): string {
  if (n >= 1_000_000) return `₦${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`;
  if (n >= 1_000) return `₦${Math.round(n / 1_000)}k`;
  return `₦${Math.round(n)}`;
}

// Dual-series monthly trend: revenue (green area+line) vs expenses (red line).
// Pure SVG, scales to container width, keeps text upright.
export function TrendChart({ points }: { points: MoneyPoint[] }) {
  const w = 340;
  const h = 170;
  const padL = 10;
  const padR = 10;
  const padT = 12;
  const padB = 26;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const max = Math.max(1, ...points.map((p) => Math.max(p.revenue, p.expenses)));
  const n = points.length;
  const x = (i: number) => padL + (n <= 1 ? innerW / 2 : (i / (n - 1)) * innerW);
  const y = (v: number) => padT + innerH - (v / max) * innerH;

  const revLine = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.revenue).toFixed(1)}`).join(" ");
  const revArea = `${revLine} L${x(n - 1).toFixed(1)},${padT + innerH} L${x(0).toFixed(1)},${padT + innerH} Z`;
  const expLine = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.expenses).toFixed(1)}`).join(" ");

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full">
      <defs>
        <linearGradient id="trendRev" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#22c55e" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#22c55e" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* gridlines */}
      {[0, 0.5, 1].map((g) => (
        <line
          key={g}
          x1={padL}
          x2={w - padR}
          y1={padT + innerH - g * innerH}
          y2={padT + innerH - g * innerH}
          stroke="#ffffff"
          strokeOpacity={0.06}
        />
      ))}
      <text x={padL} y={padT - 2} fontSize={9} className="fill-slate-500">
        {compact(max)}
      </text>
      <path d={revArea} fill="url(#trendRev)" />
      <path d={revLine} fill="none" stroke="#22c55e" strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />
      <path d={expLine} fill="none" stroke="#f87171" strokeWidth={1.8} strokeDasharray="4 3" strokeLinejoin="round" />
      {points.map((p, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(p.revenue)} r={2.6} fill="#22c55e" />
          <text x={x(i)} y={h - 9} textAnchor="middle" fontSize={9} className="fill-slate-400">
            {p.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

// Composition donut with a legend. total shown in the middle.
export function DonutChart({
  slices,
  centerValue,
  centerLabel,
}: {
  slices: Slice[];
  centerValue: string;
  centerLabel: string;
}) {
  const r = 52;
  const C = 2 * Math.PI * r;
  const total = slices.reduce((s, x) => s + x.value, 0);
  let offset = 0;
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
      <svg viewBox="0 0 140 140" className="h-36 w-36 shrink-0">
        <circle cx={70} cy={70} r={r} fill="none" stroke="#1e293b" strokeWidth={16} />
        {total > 0 &&
          slices.map((s, i) => {
            const len = (s.value / total) * C;
            const el = (
              <circle
                key={i}
                cx={70}
                cy={70}
                r={r}
                fill="none"
                stroke={s.color}
                strokeWidth={16}
                strokeDasharray={`${len} ${C - len}`}
                strokeDashoffset={-offset}
                transform="rotate(-90 70 70)"
                strokeLinecap="butt"
              />
            );
            offset += len;
            return el;
          })}
        <text x={70} y={66} textAnchor="middle" className="fill-white font-display" fontSize={17} fontWeight={700}>
          {centerValue}
        </text>
        <text x={70} y={84} textAnchor="middle" className="fill-slate-400" fontSize={9}>
          {centerLabel}
        </text>
      </svg>
      <ul className="w-full space-y-2">
        {slices.length === 0 && <li className="text-sm text-slate-500">No data yet.</li>}
        {slices.map((s) => (
          <li key={s.label} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2 text-slate-300">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
              <span className="truncate">{s.label}</span>
            </span>
            <span className="shrink-0 font-semibold text-white">
              {total > 0 ? Math.round((s.value / total) * 100) : 0}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
