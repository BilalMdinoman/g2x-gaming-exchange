"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { createPost } from "@/app/social/actions";
import { Icon } from "@/components/Icon";
import { EmojiPicker } from "@/components/EmojiPicker";

const MAX = 2000;

export function PostComposer({ userId, avatarUrl, name }: { userId: string; avatarUrl: string | null; name: string }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function pickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!f.type.startsWith("image/")) { setErr("Please choose an image."); return; }
    if (f.size > 5 * 1024 * 1024) { setErr("Image too large (max 5MB)."); return; }
    setErr(null);
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }
  function clearPhoto() { setFile(null); setPreview(null); }

  async function submit() {
    if (!text.trim() && !file) { setErr("Write something or add a photo."); return; }
    setBusy(true);
    setErr(null);
    try {
      let imagePath: string | null = null;
      if (file) {
        const supabase = createClient();
        const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
        const path = `${userId}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from("g2x-post-images").upload(path, file, { cacheControl: "3600", upsert: false });
        if (error) { setErr(`Upload failed: ${error.message}`); setBusy(false); return; }
        imagePath = path;
      }
      const res = await createPost(text, imagePath);
      if (res.error) {
        setErr(res.error);
        // If the server rejected the post (e.g. photo limit) remove the orphan upload.
        if (imagePath) { const s = createClient(); await s.storage.from("g2x-post-images").remove([imagePath]); }
        setBusy(false);
        return;
      }
      setText("");
      clearPhoto();
      setBusy(false);
      router.refresh();
    } catch {
      setErr("Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="card p-4">
      <div className="flex gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand/20 text-sm font-bold text-brand-light">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
          ) : (name || "U").charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, MAX))}
            rows={3}
            placeholder="What's happening?"
            className="w-full resize-none rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-brand"
          />
          {preview && (
            <div className="relative mt-2 inline-block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview} alt="" className="max-h-56 rounded-lg border border-white/10 object-cover" />
              <button type="button" onClick={clearPhoto} className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-navy/80 text-white backdrop-blur" aria-label="Remove photo">
                <Icon name="close" size={14} />
              </button>
            </div>
          )}
          {err && <p className="mt-2 text-sm text-danger">{err}</p>}
          <div className="mt-2 flex items-center justify-between">
            <div className="flex items-center gap-1">
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-brand-light underline underline-offset-4 hover:text-white">
                <Icon name="image" size={14} /> Add photo
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={pickPhoto} />
              </label>
              <EmojiPicker onPick={(e) => setText((t) => (t + e).slice(0, MAX))} />
            </div>
            <div className="flex items-center gap-3">
              <span className={`text-[11px] ${text.length > MAX - 100 ? "text-pending" : "text-slate-500"}`}>{text.length}/{MAX}</span>
              <button type="button" onClick={submit} disabled={busy} className="btn-primary">{busy ? "Posting…" : "Post"}</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
