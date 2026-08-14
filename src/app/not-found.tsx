import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-content flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <span className="text-5xl font-extrabold text-brand">404</span>
      <h1 className="mt-4 text-2xl font-bold text-navy">Page not found</h1>
      <p className="mt-2 max-w-sm text-slate-500">
        The page or listing you&apos;re looking for doesn&apos;t exist or may have
        been removed.
      </p>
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
