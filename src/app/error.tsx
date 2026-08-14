"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="container-content flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/15 text-brand-light"><Icon name="warning" size={24} /></span>
      <h1 className="mt-4 text-2xl font-bold text-navy">Something went wrong</h1>
      <p className="mt-2 max-w-sm text-slate-500">
        We hit an unexpected error loading this page. Please try again.
      </p>
      <button onClick={() => reset()} className="btn-primary mt-8 px-6 py-3">
        Try again
      </button>
    </div>
  );
}import { Icon } from "@/components/Icon";

