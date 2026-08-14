import type { ReactNode } from "react";

// Shared layout for info / legal pages (Terms, Privacy, Rules, Support, Community).
export function ContentPage({
  title,
  subtitle,
  updated,
  children,
}: {
  title: string;
  subtitle?: string;
  updated?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-[70vh] bg-surface">
      <div className="border-b border-white/10 bg-navy">
        <div className="container-content py-10">
          <h1 className="text-2xl font-bold text-white sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-2 max-w-2xl text-sm text-white/60">{subtitle}</p>}
          {updated && <p className="mt-3 text-xs text-white/40">Last updated: {updated}</p>}
        </div>
      </div>
      <div className="container-content py-10">
        <div className="max-w-3xl space-y-8">{children}</div>
      </div>
    </div>
  );
}

// A titled section of body copy.
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-bold text-white">{title}</h2>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-300">{children}</div>
    </section>
  );
}

// A tidy bullet list.
export function Bullets({ items }: { items: ReactNode[] }) {
  return (
    <ul className="space-y-2">
      {items.map((it, i) => (
        <li key={i} className="flex gap-2.5 text-sm leading-relaxed text-slate-300">
          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-light" />
          <span>{it}</span>
        </li>
      ))}
    </ul>
  );
}
