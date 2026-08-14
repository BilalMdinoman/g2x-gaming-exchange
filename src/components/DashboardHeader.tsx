import Link from "next/link";
import { Icon, type IconName } from "@/components/Icon";

export function DashboardHeader({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="border-b border-slate-100 bg-white">
      <div className="container-content py-8">
        <Link href="/dashboard" className="text-sm font-medium text-brand hover:text-brand-light">
          ← Dashboard
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-navy">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  ctaHref,
  ctaLabel,
}: {
  icon: IconName;
  title: string;
  body: string;
  ctaHref?: string;
  ctaLabel?: string;
}) {
  return (
    <div className="card flex flex-col items-center justify-center py-16 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/15 text-brand-light">
        <Icon name={icon} size={26} />
      </span>
      <h3 className="mt-3 font-semibold text-navy">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-slate-500">{body}</p>
      {ctaHref && ctaLabel && (
        <Link href={ctaHref} className="btn-primary mt-5">
          {ctaLabel}
        </Link>
      )}
    </div>
  );
}
