"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/Icon";

export type PickPlayer = { id: string; display_name: string | null; username: string | null; avatar_url: string | null };

function Face({ p, size = 28 }: { p: PickPlayer; size?: number }) {
  const n = p.display_name || p.username || "?";
  return (
    <span className="flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand/20 font-bold text-brand-light" style={{ height: size, width: size, fontSize: size / 2.4 }}>
      {p.avatar_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.avatar_url} alt="" className="h-full w-full object-cover" />
      ) : n.charAt(0).toUpperCase()}
    </span>
  );
}

// Searchable player dropdown: shows every player with their photo + name, filter
// by typing, click to choose. Sets a hidden input (for <form action>) and/or
// calls onChange. Reused for Admins, Featured Player, Featured Players, etc.
export function PlayerPicker({
  players,
  name,
  defaultId = "",
  placeholder = "Search players by name or username…",
  onChange,
}: {
  players: PickPlayer[];
  name?: string;
  defaultId?: string;
  placeholder?: string;
  onChange?: (id: string) => void;
}) {
  const [selected, setSelected] = useState<PickPlayer | null>(() => players.find((p) => p.id === defaultId) ?? null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? players.filter((p) => (p.display_name || "").toLowerCase().includes(q) || (p.username || "").toLowerCase().includes(q)) : players;
    return list.slice(0, 50);
  }, [query, players]);

  function pick(p: PickPlayer) { setSelected(p); setOpen(false); setQuery(""); onChange?.(p.id); }

  const box = "w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm outline-none focus:border-brand";

  return (
    <div ref={ref} className="relative">
      {name && <input type="hidden" name={name} value={selected?.id ?? ""} />}
      <button type="button" onClick={() => setOpen((o) => !o)} className={`${box} flex items-center gap-2 text-left`}>
        {selected ? (
          <>
            <Face p={selected} />
            <span className="min-w-0 flex-1 truncate text-white">
              {selected.display_name || selected.username}
              {selected.username && <span className="text-slate-500"> @{selected.username}</span>}
            </span>
          </>
        ) : (
          <span className="flex-1 text-slate-500">{placeholder}</span>
        )}
        <Icon name="chevron-down" size={16} className="shrink-0 text-slate-400" />
      </button>

      {open && (
        <div className="absolute z-40 mt-1 w-full overflow-hidden rounded-xl border border-white/10 bg-navy shadow-glow">
          <div className="border-b border-white/10 p-2">
            <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5">
              <Icon name="search" size={14} className="text-slate-400" />
              <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Type a name or @username…" className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500" />
            </div>
          </div>
          <div className="max-h-64 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-slate-500">No players found.</p>
            ) : (
              filtered.map((p) => (
                <button key={p.id} type="button" onClick={() => pick(p)} className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-white/5">
                  <Face p={p} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-white">{p.display_name || p.username || "Player"}</span>
                    {p.username && <span className="block truncate text-[11px] text-slate-500">@{p.username}</span>}
                  </span>
                  {selected?.id === p.id && <Icon name="check" size={14} className="shrink-0 text-brand-light" />}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
