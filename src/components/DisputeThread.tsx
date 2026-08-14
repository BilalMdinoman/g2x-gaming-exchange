"use client";

import { Icon } from "@/components/Icon";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { addDisputeMessage } from "@/app/disputes/actions";
import type { DisputeMessage } from "@/lib/disputes";

type Pending = {
  blob: Blob;
  type: "image" | "audio";
  previewUrl: string;
  ext: string;
};

// A real chat thread for a dispute: text, photos from device, and voice notes.
// `viewerId` is the current user's id (own messages align right + storage folder).
export function DisputeThread({
  orderId,
  messages,
  viewerId,
  open,
}: {
  orderId: string;
  messages: DisputeMessage[];
  viewerId: string;
  open: boolean;
}) {
  const [body, setBody] = useState("");
  const [attachment, setAttachment] = useState<Pending | null>(null);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  function clearAttachment() {
    if (attachment) URL.revokeObjectURL(attachment.previewUrl);
    setAttachment(null);
  }

  function onPickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setError("Image is too large (max 25MB).");
      return;
    }
    clearAttachment();
    setError(null);
    const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
    setAttachment({ blob: file, type: "image", previewUrl: URL.createObjectURL(file), ext });
  }

  async function startRecording() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        clearAttachment();
        setAttachment({
          blob,
          type: "audio",
          previewUrl: URL.createObjectURL(blob),
          ext: "webm",
        });
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
      setSeconds(0);
      timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch {
      setError("Couldn't access the microphone. Please allow mic access and try again.");
    }
  }

  function stopRecording() {
    recorderRef.current?.stop();
    recorderRef.current = null;
    setRecording(false);
    if (timerRef.current) clearInterval(timerRef.current);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim() && !attachment) return;
    setPending(true);
    setError(null);
    try {
      let url: string | null = null;
      let type: string | null = null;

      if (attachment) {
        const supabase = createClient();
        const path = `${viewerId}/${crypto.randomUUID()}.${attachment.ext}`;
        const { error: upErr } = await supabase.storage
          .from("dispute-media")
          .upload(path, attachment.blob, { cacheControl: "3600", upsert: false });
        if (upErr) {
          setError(`Upload failed: ${upErr.message}`);
          setPending(false);
          return;
        }
        url = supabase.storage.from("dispute-media").getPublicUrl(path).data.publicUrl;
        type = attachment.type;
      }

      const res = await addDisputeMessage(orderId, body.trim(), url, type);
      if (res.error) {
        setError(res.error);
      } else {
        setBody("");
        clearAttachment();
        router.refresh();
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-4">
      {messages.length === 0 ? (
        <p className="text-sm text-slate-500">No messages yet.</p>
      ) : (
        <ul className="space-y-3">
          {messages.map((m) => {
            const mine = m.authorId === viewerId;
            return (
              <li key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                    mine ? "bg-brand text-white" : "bg-surface text-navy"
                  }`}
                >
                  <p className={`text-xs font-semibold ${mine ? "text-white/70" : "text-slate-500"}`}>
                    {m.authorName ?? "User"}
                  </p>

                  {m.body && <p className="mt-0.5 whitespace-pre-wrap break-words">{m.body}</p>}

                  {m.attachmentUrl && m.attachmentType === "image" && (
                    <a href={m.attachmentUrl} target="_blank" rel="noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={m.attachmentUrl}
                        alt="attachment"
                        className="mt-2 max-h-60 rounded-lg border border-black/5 object-cover"
                      />
                    </a>
                  )}

                  {m.attachmentUrl && m.attachmentType === "audio" && (
                    <audio controls src={m.attachmentUrl} className="mt-2 w-56 max-w-full" />
                  )}

                  <p className={`mt-1 text-[10px] ${mine ? "text-white/60" : "text-slate-400"}`}>
                    {new Date(m.createdAt).toLocaleString()}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {open ? (
        <form onSubmit={onSubmit} className="mt-4 space-y-2">
          {/* Attachment preview */}
          {attachment && (
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-surface p-3">
              {attachment.type === "image" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={attachment.previewUrl} alt="preview" className="h-16 w-16 rounded-lg object-cover" />
              ) : (
                <audio controls src={attachment.previewUrl} className="w-48" />
              )}
              <span className="text-xs text-slate-500">
                {attachment.type === "image" ? "Photo ready to send" : "Voice note ready to send"}
              </span>
              <button
                type="button"
                onClick={clearAttachment}
                className="ml-auto text-xs font-medium text-danger"
              >
                Remove
              </button>
            </div>
          )}

          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={3}
            placeholder="Type a message…"
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          />

          {error && <p className="text-sm text-danger">{error}</p>}

          <div className="flex flex-wrap items-center gap-2">
            {/* Photo */}
            <label className="btn-secondary cursor-pointer px-3 py-2 text-sm">
              <Icon name="image" size={16} /> Photo
              <input type="file" accept="image/*" className="hidden" onChange={onPickPhoto} />
            </label>

            {/* Voice note */}
            {!recording ? (
              <button
                type="button"
                onClick={startRecording}
                disabled={pending}
                className="btn-secondary px-3 py-2 text-sm"
              >
                <Icon name="mic" size={16} /> Voice note
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                className="btn-secondary border-danger/40 px-3 py-2 text-sm text-danger"
              >
                ⏹ Stop ({seconds}s)
              </button>
            )}

            <button
              type="submit"
              disabled={pending || recording}
              className="btn-primary ml-auto px-5 py-2.5 text-sm"
            >
              {pending ? "Sending…" : "Send"}
            </button>
          </div>
          {recording && (
            <p className="text-xs text-danger">● Recording… tap Stop when you&apos;re done.</p>
          )}
        </form>
      ) : (
        <p className="mt-4 rounded-xl bg-surface p-3 text-xs text-slate-500">
          This dispute is closed. No new messages can be added.
        </p>
      )}
    </div>
  );
}
