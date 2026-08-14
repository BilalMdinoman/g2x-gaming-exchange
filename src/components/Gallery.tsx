"use client";

import { useState } from "react";
import { CoverArt } from "@/components/CoverArt";
import { Icon } from "@/components/Icon";
import type { MediaItem } from "@/lib/queries";

export function Gallery({
  media,
  gameSlug,
  baseSeed,
}: {
  media: MediaItem[];
  gameSlug: string;
  baseSeed: string;
}) {
  const [active, setActive] = useState(0);

  // Fallback: no uploaded media → show on-brand cover art variants.
  if (!media || media.length === 0) {
    const seeds = [`${baseSeed}-0`, `${baseSeed}-1`, `${baseSeed}-2`];
    return (
      <div>
        <div className="relative aspect-[4/3] w-full overflow-hidden">
          <CoverArt gameSlug={gameSlug} seed={seeds[active]} label />
        </div>
        <div className="mt-3 flex gap-3">
          {seeds.map((s, i) => (
            <button
              key={s}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`View ${i + 1}`}
              className={`relative h-20 w-24 overflow-hidden rounded-xl border-2 transition ${
                active === i ? "border-brand" : "border-transparent opacity-70 hover:opacity-100"
              }`}
            >
              <CoverArt gameSlug={gameSlug} seed={s} />
            </button>
          ))}
        </div>
      </div>
    );
  }

  const current = media[Math.min(active, media.length - 1)];

  return (
    <div>
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-navy">
        {current.type === "image" ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={current.url} alt="Account media" className="h-full w-full object-cover" />
        ) : (
          <video src={current.url} controls playsInline className="h-full w-full object-cover" />
        )}
      </div>
      {media.length > 1 && (
        <div className="mt-3 flex flex-wrap gap-3">
          {media.map((m, i) => (
            <button
              key={m.url}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`View ${i + 1}`}
              className={`relative h-20 w-24 overflow-hidden rounded-xl border-2 bg-slate-100 transition ${
                active === i ? "border-brand" : "border-transparent opacity-70 hover:opacity-100"
              }`}
            >
              {m.type === "image" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.url} alt="" className="h-full w-full object-cover" />
              ) : (
                <>
                  <video src={m.url} muted className="h-full w-full object-cover" />
                  <span className="absolute inset-0 flex items-center justify-center text-white"><Icon name="play" size={18} className="fill-white" /></span>
                </>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
