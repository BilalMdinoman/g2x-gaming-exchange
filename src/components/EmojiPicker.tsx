"use client";

import { useEffect, useRef, useState } from "react";

const EMOJIS = [
  "😀","😁","😂","🤣","😅","😊","😍","😎","🤩","😉","😌","🙂","😴","🤔","🙃","😬",
  "😭","😤","😳","🥵","🤯","🥳","😇","😐","👍","👎","👏","🙌","🙏","💪","🤝","👀",
  "✌️","🤙","👊","🔥","💯","❤️","🧡","💙","💜","🖤","💔","⭐","✨","🎉","🎮","🏆",
  "🥇","⚽","🎯","💰","💎","😱","😮","😢","😆","😋","🤗","💥","⚡","🚀","😏","😅",
];

export function EmojiPicker({ onPick, className = "" }: { onPick: (emoji: string) => void; className?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/5 hover:text-brand-light"
        aria-label="Add emoji"
      >
        <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
          <circle cx="12" cy="12" r="9" />
          <path d="M8 14s1.5 2 4 2 4-2 4-2" />
          <line x1="9" y1="9" x2="9.01" y2="9" />
          <line x1="15" y1="9" x2="15.01" y2="9" />
        </svg>
      </button>
      {open && (
        <div className="absolute bottom-10 right-0 z-30 grid max-h-48 w-64 grid-cols-8 gap-0.5 overflow-y-auto rounded-xl border border-white/10 bg-navy p-2 shadow-glow">
          {EMOJIS.map((e, i) => (
            <button
              key={`${e}-${i}`}
              type="button"
              onClick={() => { onPick(e); setOpen(false); }}
              className="flex h-7 w-7 items-center justify-center rounded-md text-lg hover:bg-white/10"
            >
              {e}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
