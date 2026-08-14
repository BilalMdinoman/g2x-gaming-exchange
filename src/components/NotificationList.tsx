"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { markRead, markAllRead } from "@/app/dashboard/notifications/actions";
import type { NotificationRow } from "@/lib/notifications";

const ICONS: Record<string, IconName> = {
  order: "bag",
  payment: "card",
  delivery: "check",
  dispute: "scale",
  payout: "coin",
  listing: "tag",
};

function timeAgo(iso: string): string {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(iso).toLocaleDateString();
}

export function NotificationList({ items }: { items: NotificationRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [rows, setRows] = useState(items);
  const unread = rows.filter((n) => !n.readAt).length;

  function open(n: NotificationRow) {
    if (!n.readAt) {
      setRows((r) => r.map((x) => (x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x)));
      markRead(n.id);
    }
    if (n.link) router.push(n.link);
  }

  function onMarkAll() {
    setRows((r) => r.map((x) => ({ ...x, readAt: x.readAt ?? new Date().toISOString() })));
    startTransition(async () => {
      await markAllRead();
      router.refresh();
    });
  }

  return (
    <div>
      {unread > 0 && (
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm text-slate-400">
            {unread} unread notification{unread === 1 ? "" : "s"}
          </p>
          <button
            onClick={onMarkAll}
            disabled={pending}
            className="btn-secondary px-4 py-2 text-sm"
          >
            {pending ? "…" : "Mark all as read"}
          </button>
        </div>
      )}

      <ul className="space-y-2">
        {rows.map((n) => {
          const unreadRow = !n.readAt;
          return (
            <li key={n.id}>
              <button
                onClick={() => open(n)}
                className={`card flex w-full items-start gap-3 p-4 text-left transition hover:border-brand/40 ${
                  unreadRow ? "border-brand/30" : "opacity-80"
                }`}
              >
                <span
                  className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full ${
                    unreadRow ? "bg-brand/15 text-brand-light" : "bg-white/5 text-slate-400"
                  }`}
                >
                  <Icon name={ICONS[n.type] ?? "bell"} className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="font-semibold text-white">{n.title}</span>
                    {unreadRow && <span className="h-2 w-2 shrink-0 rounded-full bg-brand" />}
                  </span>
                  {n.body && <span className="mt-0.5 block text-sm text-slate-400">{n.body}</span>}
                  <span className="mt-1 block text-xs text-slate-500">{timeAgo(n.createdAt)}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
