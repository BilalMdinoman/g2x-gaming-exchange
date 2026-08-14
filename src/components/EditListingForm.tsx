"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GAMES } from "@/lib/data";
import { formatNaira, calcFees, DEFAULT_COMMISSION, type Commission } from "@/lib/format";
import { updateListing } from "@/app/dashboard/listings/actions";

const PLATFORMS = ["Android", "iOS", "Android and iOS", "PC"];

type RawListing = {
  id: string;
  game_slug: string;
  title: string;
  price: number;
  platform: string | null;
  description: string | null;
  attributes: Record<string, string | number> | null;
};

export function EditListingForm({
  listing,
  commission = DEFAULT_COMMISSION,
}: {
  listing: RawListing;
  commission?: Commission;
}) {
  const router = useRouter();
  const game = GAMES.find((g) => g.slug === listing.game_slug);

  const [title, setTitle] = useState(listing.title);
  const [price, setPrice] = useState(String(listing.price));
  const [platform, setPlatform] = useState(listing.platform ?? PLATFORMS[0]);
  const [description, setDescription] = useState(listing.description ?? "");
  const [attrs, setAttrs] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(listing.attributes ?? {})) out[k] = String(v);
    return out;
  });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const priceNum = Number(price) || 0;
  const fees = calcFees(priceNum, commission);
  const cls =
    "w-full rounded-xl border border-white/10 bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const res = await updateListing({
      id: listing.id,
      title,
      price: priceNum,
      platform,
      description,
      attributes: attrs,
    });
    setPending(false);
    if (res.error) setError(res.error);
    else router.push("/dashboard/listings");
  }

  return (
    <form onSubmit={onSubmit} className="max-w-2xl space-y-6">
      <div className="card p-6">
        <p className="text-sm text-slate-400">
          Game: <span className="font-semibold text-white">{game?.name ?? listing.game_slug}</span>{" "}
          (photos are managed from the listing; here you can update the details)
        </p>

        <div className="mt-5 space-y-4">
          <label className="block">
            <span className="text-sm font-semibold text-white">Title</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className={`mt-1.5 ${cls}`} />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-sm font-semibold text-white">Price (₦)</span>
              <input
                type="number"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className={`mt-1.5 ${cls}`}
              />
            </label>
            <label className="block">
              <span className="text-sm font-semibold text-white">Platform</span>
              <select value={platform} onChange={(e) => setPlatform(e.target.value)} className={`mt-1.5 ${cls}`}>
                {PLATFORMS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </label>
          </div>

          {game && game.attributes.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2">
              {game.attributes.map((key) => (
                <label key={key} className="block">
                  <span className="text-sm font-semibold text-white">{key}</span>
                  <input
                    value={attrs[key] ?? ""}
                    onChange={(e) => setAttrs((a) => ({ ...a, [key]: e.target.value }))}
                    className={`mt-1.5 ${cls}`}
                  />
                </label>
              ))}
            </div>
          )}

          <label className="block">
            <span className="text-sm font-semibold text-white">Description</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={5}
              className={`mt-1.5 ${cls}`}
            />
          </label>
        </div>

        <p className="mt-4 text-xs text-slate-400">
          Buyer pays {formatNaira(fees.buyerTotal)} · you receive {formatNaira(fees.sellerReceives)}
        </p>
        {error && <p className="mt-3 text-sm text-danger">{error}</p>}
        <div className="mt-5 flex gap-2">
          <button type="submit" disabled={pending} className="btn-primary px-6 py-2.5">
            {pending ? "Saving…" : "Save changes"}
          </button>
          <button type="button" onClick={() => router.back()} className="btn-secondary px-6 py-2.5">
            Cancel
          </button>
        </div>
      </div>
    </form>
  );
}
