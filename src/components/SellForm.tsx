"use client";

import { useRef, useState } from "react";
import { GAMES } from "@/lib/data";
import { formatNaira, calcFees, DEFAULT_COMMISSION, type Commission } from "@/lib/format";
import { CoverArt } from "@/components/CoverArt";
import { createListing, type MediaInput } from "@/app/sell/actions";
import { createClient } from "@/lib/supabase/client";
import { Icon } from "@/components/Icon";

const PLATFORMS = ["Android", "iOS", "Android and iOS", "PC"];
const MAX_PHOTOS = 10;
const MAX_VIDEOS = 1;

type MediaFile = {
  id: string;
  file: File;
  previewUrl: string;
  type: "image" | "video";
};

export function SellForm({ commission = DEFAULT_COMMISSION }: { commission?: Commission }) {
  const [gameSlug, setGameSlug] = useState(GAMES[0].slug);
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState<string>("");
  const [platform, setPlatform] = useState(PLATFORMS[0]);
  const [description, setDescription] = useState("");
  const [attrs, setAttrs] = useState<Record<string, string>>({});
  const [accountInfo, setAccountInfo] = useState<Record<string, string>>({});
  const [infoConfirmed, setInfoConfirmed] = useState(false);
  const [media, setMedia] = useState<MediaFile[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [newId, setNewId] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const game = GAMES.find((g) => g.slug === gameSlug)!;
  const priceNum = Number(price) || 0;
  const fees = calcFees(priceNum, commission);
  const photoCount = media.filter((m) => m.type === "image").length;
  const videoCount = media.filter((m) => m.type === "video").length;
  const firstPhoto = media.find((m) => m.type === "image");

  function setAttr(key: string, value: string) {
    setAttrs((a) => ({ ...a, [key]: value }));
  }

  function setInfo(key: string, value: string) {
    setAccountInfo((a) => ({ ...a, [key]: value }));
  }

  function onPickFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    setError(null);
    setMedia((prev) => {
      let photos = prev.filter((m) => m.type === "image").length;
      let videos = prev.filter((m) => m.type === "video").length;
      const additions: MediaFile[] = [];
      for (const file of files) {
        const isVideo = file.type.startsWith("video");
        if (isVideo) {
          if (videos >= MAX_VIDEOS) {
            setError(`You can add up to ${MAX_VIDEOS} video.`);
            continue;
          }
          videos++;
        } else if (file.type.startsWith("image")) {
          if (photos >= MAX_PHOTOS) {
            setError(`You can add up to ${MAX_PHOTOS} photos.`);
            continue;
          }
          photos++;
        } else {
          continue; // unsupported type
        }
        additions.push({
          id: crypto.randomUUID(),
          file,
          previewUrl: URL.createObjectURL(file),
          type: isVideo ? "video" : "image",
        });
      }
      return [...prev, ...additions];
    });
    if (fileInput.current) fileInput.current.value = "";
  }

  function removeMedia(id: string) {
    setMedia((prev) => {
      const found = prev.find((m) => m.id === id);
      if (found) URL.revokeObjectURL(found.previewUrl);
      return prev.filter((m) => m.id !== id);
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (description.trim().length < 20) {
      setError("Please write a description of at least 20 characters.");
      return;
    }
    if (photoCount < 1) {
      setError("Please add at least one photo of the account.");
      return;
    }
    const missing = game.accountInfo.find(
      (f) => f.required && !(accountInfo[f.key] ?? "").trim()
    );
    if (missing) {
      setError(`Please provide the account "${missing.label}".`);
      return;
    }
    if (!infoConfirmed) {
      setError("Please confirm the account information is accurate and functional.");
      return;
    }

    setPending(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setError("Your session expired. Please log in again.");
        setPending(false);
        return;
      }

      // Upload photos first, then the video, so display order is nice.
      const ordered = [
        ...media.filter((m) => m.type === "image"),
        ...media.filter((m) => m.type === "video"),
      ];
      const groupId = crypto.randomUUID();
      const uploaded: MediaInput[] = [];

      for (let i = 0; i < ordered.length; i++) {
        const m = ordered[i];
        setProgress(`Uploading ${i + 1} of ${ordered.length}…`);
        const ext = (m.file.name.split(".").pop() || "bin").toLowerCase();
        const path = `${user.id}/${groupId}/${i}-${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from("listing-media")
          .upload(path, m.file, { cacheControl: "3600", upsert: false });
        if (upErr) {
          setError(`Upload failed: ${upErr.message}`);
          setPending(false);
          setProgress(null);
          return;
        }
        const {
          data: { publicUrl },
        } = supabase.storage.from("listing-media").getPublicUrl(path);
        uploaded.push({ url: publicUrl, type: m.type });
      }

      setProgress("Saving listing…");
      const result = await createListing({
        gameSlug,
        title,
        price: priceNum,
        platform,
        description,
        attributes: attrs,
        media: uploaded,
        accountInfo,
        accountInfoConfirmed: infoConfirmed,
      });

      setPending(false);
      setProgress(null);
      if (result.error) {
        setError(result.error);
        return;
      }
      setNewId(result.id ?? null);
      setSubmitted(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setPending(false);
      setProgress(null);
      setError("Something went wrong while uploading. Please try again.");
    }
  }

  if (submitted) {
    return (
      <div className="card mx-auto max-w-xl p-8 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success/10 text-success">
          <Icon name="check" size={30} />
        </span>
        <h2 className="mt-4 text-xl font-bold text-navy">
          Listing submitted for review
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          Your <b>{game.name}</b> listing{title ? ` “${title}”` : ""} has been
          saved{newId ? ` as ${newId}` : ""} with your photos. Its status is now{" "}
          <span className="badge-pending">Pending review</span>. An admin will
          approve it before it appears in the marketplace.
        </p>
        <p className="mt-4 rounded-xl bg-success/5 p-3 text-xs text-success">
          Saved to the database. You can see it in your dashboard.
        </p>
        <button
          onClick={() => {
            setSubmitted(false);
            setNewId(null);
            setTitle("");
            setPrice("");
            setDescription("");
            setAttrs({});
            setAccountInfo({});
            setInfoConfirmed(false);
            media.forEach((m) => URL.revokeObjectURL(m.previewUrl));
            setMedia([]);
          }}
          className="btn-primary mt-6 px-6 py-3"
        >
          Create another listing
        </button>
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      {/* FORM */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Game picker */}
        <div className="card p-5">
          <label className="text-sm font-semibold text-navy">Game</label>
          <p className="text-xs text-slate-500">
            The account fields below adapt to the game you pick.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {GAMES.map((g) => (
              <button
                key={g.slug}
                type="button"
                onClick={() => {
                  setGameSlug(g.slug);
                  setAttrs({});
                  setAccountInfo({});
                  setInfoConfirmed(false);
                }}
                className={`flex items-center gap-2 rounded-xl border-2 px-3 py-3 text-sm font-medium transition ${
                  gameSlug === g.slug
                    ? "border-brand bg-brand/5 text-brand"
                    : "border-slate-200 text-slate-600 hover:border-slate-300"
                }`}
              >
                {g.name}
              </button>
            ))}
          </div>
        </div>

        {/* Photos & video */}
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-navy">
                Photos &amp; video <span className="text-danger">*</span>
              </h3>
              <p className="text-xs text-slate-500">
                Add up to {MAX_PHOTOS} photos and 1 video from your device. At
                least one photo is required.
              </p>
            </div>
            <span className="text-xs font-medium text-slate-400">
              {photoCount}/{MAX_PHOTOS} photos · {videoCount}/{MAX_VIDEOS} video
            </span>
          </div>

          <input
            ref={fileInput}
            type="file"
            accept="image/*,video/*"
            multiple
            onChange={onPickFiles}
            className="hidden"
          />

          <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4">
            {media.map((m) => (
              <div
                key={m.id}
                className="group relative aspect-square overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
              >
                {m.type === "image" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.previewUrl} alt="preview" className="h-full w-full object-cover" />
                ) : (
                  <video src={m.previewUrl} muted className="h-full w-full object-cover" />
                )}
                {m.type === "video" && (
                  <span className="absolute bottom-1 left-1 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    Video
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => removeMedia(m.id)}
                  className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-xs text-white opacity-90 hover:bg-danger"
                  aria-label="Remove"
                >
                  <Icon name="close" size={14} />
                </button>
              </div>
            ))}

            {media.length < MAX_PHOTOS + MAX_VIDEOS && (
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className="flex aspect-square flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 text-slate-400 transition hover:border-brand hover:text-brand"
              >
                <span className="text-2xl">＋</span>
                <span className="mt-1 text-xs font-medium">Add media</span>
              </button>
            )}
          </div>
          <p className="mt-3 text-xs text-slate-400">
            The first photo becomes the cover image. Never include your login
            password in photos.
          </p>
        </div>

        {/* General fields */}
        <div className="card space-y-4 p-5">
          <div>
            <label className="text-sm font-semibold text-navy">Title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder={`e.g. ${game.name} Elite Account, Stacked Squad`}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-semibold text-navy">Price (₦)</label>
              <input
                value={price}
                onChange={(e) => setPrice(e.target.value.replace(/[^0-9]/g, ""))}
                inputMode="numeric"
                required
                placeholder="15000"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              />
            </div>
            <div>
              <label className="text-sm font-semibold text-navy">Platform</label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              >
                {PLATFORMS.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-sm font-semibold text-navy">
              Description <span className="text-danger">*</span>
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              required
              placeholder="Describe the account honestly, history, what's included, and how you'll hand it over. (min 20 characters)"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
            />
            <p className="mt-1 text-xs text-slate-400">
              {description.trim().length}/20 characters minimum
            </p>
          </div>
        </div>

        {/* Game-specific attributes (dynamic) */}
        <div className="card space-y-4 p-5">
          <div>
            <h3 className="text-sm font-semibold text-navy">{game.name} details</h3>
            <p className="text-xs text-slate-500">
              These fields are specific to {game.name}.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {game.attributes.map((attr) => (
              <div key={attr}>
                <label className="text-sm font-medium text-slate-600">{attr}</label>
                <input
                  value={attrs[attr] ?? ""}
                  onChange={(e) => setAttr(attr, e.target.value)}
                  placeholder={attr}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-surface px-4 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Secure account access info (mandatory, private) */}
        <div className="card space-y-4 p-5">
          <div className="flex items-start gap-2">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand/15 text-brand-light">
              <Icon name="lock" size={16} />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-navy">
                Account access information <span className="text-danger">*</span>
              </h3>
              <p className="text-xs text-slate-500">
                Required so the buyer can complete the handover. This is stored
                securely and is <b>never shown publicly</b>. Only you, and the
                buyer during their order, ever see it.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {game.accountInfo.map((field) => (
              <div key={field.key} className={field.multiline ? "sm:col-span-2" : ""}>
                <label className="text-sm font-medium text-slate-600">
                  {field.label}
                  {field.required && <span className="text-danger"> *</span>}
                </label>
                {field.multiline ? (
                  <textarea
                    value={accountInfo[field.key] ?? ""}
                    onChange={(e) => setInfo(field.key, e.target.value)}
                    rows={3}
                    placeholder={field.placeholder}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-surface px-4 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                  />
                ) : (
                  <input
                    value={accountInfo[field.key] ?? ""}
                    onChange={(e) => setInfo(field.key, e.target.value)}
                    placeholder={field.placeholder}
                    autoComplete="off"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-surface px-4 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                  />
                )}
              </div>
            ))}
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-surface p-3">
            <input
              type="checkbox"
              checked={infoConfirmed}
              onChange={(e) => setInfoConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-brand"
            />
            <span className="text-xs text-slate-500">
              I confirm this information belongs to the listed account, is
              accurate and functional. I understand that providing false,
              misleading or invalid information may result in listing removal,
              suspension or permanent restriction under G2X policy.
            </span>
          </label>
        </div>

        {error && (
          <p className="rounded-xl bg-danger/5 p-3 text-sm text-danger">{error}</p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="btn-primary w-full py-4 text-base"
        >
          {pending ? progress ?? "Saving…" : "Submit listing for review"}
        </button>
      </form>

      {/* LIVE PREVIEW + FEES */}
      <aside className="space-y-5">
        <div className="lg:sticky lg:top-24">
          <h3 className="mb-2 text-sm font-semibold text-navy">Live preview</h3>
          <div className="card overflow-hidden">
            <div className="relative aspect-[4/3] w-full">
              {firstPhoto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={firstPhoto.previewUrl} alt="cover" className="h-full w-full object-cover" />
              ) : (
                <CoverArt gameSlug={gameSlug} seed={title || gameSlug} label />
              )}
            </div>
            <div className="p-4">
              <p className="line-clamp-2 text-sm font-semibold text-navy">
                {title || `Your ${game.name} account title`}
              </p>
              <p className="mt-3 text-lg font-bold text-navy">
                {formatNaira(priceNum)}
              </p>
            </div>
          </div>

          <div className="card mt-4 p-4">
            <h4 className="text-sm font-semibold text-navy">Pricing</h4>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Your price</dt>
                <dd className="font-medium text-navy">{formatNaira(fees.listingPrice)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Platform fee (buyer pays)</dt>
                <dd className="font-medium text-navy">{formatNaira(fees.platformFee)}</dd>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-2">
                <dt className="font-semibold text-success">You receive</dt>
                <dd className="font-bold text-success">{formatNaira(fees.sellerReceives)}</dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-slate-400">
              Fees are configurable by the platform. Buyers always see the total
              before paying.
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
}
