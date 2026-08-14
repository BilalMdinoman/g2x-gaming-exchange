import Link from "next/link";

export function Placeholder({
  title,
  intro,
  phase,
}: {
  title: string;
  intro: string;
  phase?: string;
}) {
  return (
    <div className="container-content flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <span className="badge-brand">{phase ?? "Coming soon"}</span>
      <h1 className="mt-4 text-3xl font-bold text-navy">{title}</h1>
      <p className="mt-3 max-w-md text-slate-500">{intro}</p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link href="/marketplace" className="btn-primary px-6 py-3">
          Browse Marketplace
        </Link>
        <Link href="/" className="btn-secondary px-6 py-3">
          Back Home
        </Link>
      </div>
    </div>
  );
}
