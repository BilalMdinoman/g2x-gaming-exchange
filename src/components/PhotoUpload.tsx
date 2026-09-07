"use client";

import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Icon } from "@/components/Icon";

// Recommended source dimensions per target aspect. We NEVER downscale the
// upload (the original file is stored as-is for maximum quality) — instead we
// detect the picked image's real resolution and warn if it is too small for
// its slot, so banners/posters stay sharp.
const RECOMMEND: Record<string, { w: number; h: number }> = {
  "aspect-[21/9]": { w: 1680, h: 720 },
  "aspect-[16/9]": { w: 1600, h: 900 },
  "aspect-[4/3]": { w: 1200, h: 900 },
  "aspect-square": { w: 1000, h: 1000 },
};

function readDimensions(file: File): Promise<{ w: number; h: number }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ w: img.naturalWidth, h: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      resolve({ w: 0, h: 0 });
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });
}

// Reusable "upload a photo from your device" control (no URLs anywhere).
// Uploads the ORIGINAL file straight to the public gaming-media bucket (no
// compression / no resize) and stores the resulting URL in a hidden input, so
// the existing server actions keep working unchanged.
export function PhotoUpload({
  name,
  defaultUrl,
  label = "Upload photo",
  aspect = "aspect-[16/9]",
}: {
  name: string;
  defaultUrl?: string | null;
  label?: string;
  aspect?: string;
}) {
  const [url, setUrl] = useState<string>(defaultUrl ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [lowRes, setLowRes] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const supabase = createClient();

  const rec = RECOMMEND[aspect] ?? { w: 1200, h: 800 };

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr(null);
    setLowRes(false);
    setDims(null);
    setBusy(true);
    try {
      // Detect real resolution first (for the sharpness warning).
      const d = await readDimensions(file);
      if (d.w > 0) {
        setDims(d);
        // Flag as low-res if noticeably below the recommended source size.
        if (d.w < rec.w * 0.8 || d.h < rec.h * 0.8) setLowRes(true);
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();
      const uid = user?.id ?? "anon";
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
      const path = `${uid}/${crypto.randomUUID()}.${ext}`;
      // Original file, original quality — cached hard for fast, crisp delivery.
      const { error } = await supabase.storage.from("gaming-media").upload(path, file, {
        upsert: false,
        contentType: file.type,
        cacheControl: "31536000",
      });
      if (error) {
        setErr(error.message);
      } else {
        const { data } = supabase.storage.from("gaming-media").getPublicUrl(path);
        setUrl(data.publicUrl);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <input type="hidden" name={name} value={url} />
      <div className={`relative w-full overflow-hidden rounded-xl border border-slate-200 bg-surface ${aspect}`}>
        {url ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt="" className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => setUrl("")}
              className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
              aria-label="Remove photo"
            >
              <Icon name="close" size={16} />
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-400 transition hover:text-brand-light"
          >
            <Icon name="image" size={26} />
            <span className="text-sm font-medium">{busy ? "Uploading…" : label}</span>
            <span className="text-xs text-slate-500">Tap to choose from your device</span>
          </button>
        )}
      </div>

      {/* Guidance / quality feedback */}
      {!url && (
        <p className="mt-1.5 text-xs text-slate-500">
          For a sharp result use a high-resolution image, at least {rec.w}×{rec.h}px.
        </p>
      )}
      {dims && dims.w > 0 && (
        <p className={`mt-1.5 text-xs ${lowRes ? "text-pending" : "text-[#4ade80]"}`}>
          {lowRes ? (
            <>Low resolution ({dims.w}×{dims.h}). This may look blurry — use at least {rec.w}×{rec.h}px for best quality.</>
          ) : (
            <>High quality ({dims.w}×{dims.h}) — looks great.</>
          )}
        </p>
      )}

      {url && (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="mt-2 text-xs font-semibold text-brand-light hover:text-white"
        >
          {busy ? "Uploading…" : "Replace photo"}
        </button>
      )}
      {err && <p className="mt-1.5 text-xs text-[#f87171]">{err}</p>}
      <input ref={inputRef} type="file" accept="image/*" onChange={onFile} className="hidden" />
    </div>
  );
}
