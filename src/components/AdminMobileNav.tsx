"use client";

import { useState } from "react";
import Link from "next/link";
import { signOut } from "@/app/auth/actions";
import { Icon, type IconName } from "@/components/Icon";

type Item = { label: string; icon: IconName; href: string };

// Admin mobile navigation — mirrors the private Tournament Hub pattern:
// a sticky top bar + a fixed bottom nav + a slide-out full menu. Replaces the
// old top pill bar. Only rendered on the /admin dashboard (lg:hidden).
export function AdminMobileNav({
  menu,
  quick,
  unread,
  title = "Overview",
  avatarUrl = null,
  name = "Admin",
}: {
  menu: Item[];
  quick: { label: string; href: string }[];
  unread: number;
  title?: string;
  avatarUrl?: string | null;
  name?: string;
}) {
  const [open, setOpen] = useState(false);
  const bottom = menu.slice(0, 4); // Overview, Tournaments, Players, Finance

  return (
    <>
      {/* top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/10 bg-navy/90 px-4 py-3 backdrop-blur lg:hidden">
        <span className="font-display text-lg font-bold text-white">
          G2<span className="text-brand-light">X</span>{" "}
          <span className="text-[10px] uppercase tracking-wide text-slate-500">Admin</span>
        </span>
        <span className="truncate text-sm font-semibold text-white">{title}</span>
        <div className="flex items-center gap-3">
          <Link href="/dashboard/notifications" className="relative text-slate-300" aria-label="Notifications">
            <Icon name="bell" size={20} />
            {unread > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[9px] font-bold text-white">
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </Link>
          <Link href="/dashboard/settings" aria-label="Your profile" className="shrink-0">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt="" className="h-8 w-8 rounded-full object-cover ring-1 ring-white/15" />
            ) : (
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand/20 text-xs font-bold text-brand-light ring-1 ring-white/15">
                {name.charAt(0).toUpperCase()}
              </span>
            )}
          </Link>
        </div>
      </header>

      {/* bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-white/10 bg-navy/95 px-2 py-2 backdrop-blur lg:hidden">
        {bottom.map((b) => (
          <Link
            key={b.label}
            href={b.href}
            className={`flex flex-1 flex-col items-center gap-0.5 py-1 text-[10px] font-semibold ${
              b.href === "/admin" ? "text-brand-light" : "text-slate-500"
            }`}
          >
            <Icon name={b.icon} size={20} /> {b.label}
          </Link>
        ))}
        <button
          onClick={() => setOpen(true)}
          className="flex flex-1 flex-col items-center gap-0.5 py-1 text-[10px] font-semibold text-slate-500"
        >
          <Icon name="menu" size={20} /> More
        </button>
      </nav>

      {/* slide-out full menu */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 flex-col border-r border-white/10 bg-navy p-4">
            <div className="mb-4 flex items-center justify-between">
              <span className="font-display text-lg font-bold text-white">
                G2<span className="text-brand-light">X</span>{" "}
                <span className="text-[10px] uppercase tracking-wide text-slate-500">Admin</span>
              </span>
              <button onClick={() => setOpen(false)} aria-label="Close menu">
                <Icon name="close" size={20} className="text-slate-400" />
              </button>
            </div>

            <nav className="flex-1 space-y-1 overflow-y-auto">
              {menu.map((m) => (
                <Link
                  key={m.label}
                  href={m.href}
                  onClick={() => setOpen(false)}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
                    m.href === "/admin" ? "bg-brand text-white" : "text-slate-300 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <Icon name={m.icon} size={16} /> {m.label}
                </Link>
              ))}

              <p className="mb-2 mt-5 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-600">
                Quick Actions
              </p>
              {quick.map((q) => (
                <Link
                  key={q.label}
                  href={q.href}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 px-3 py-2 text-sm text-brand-light hover:text-white"
                >
                  <span className="text-base leading-none">+</span> {q.label}
                </Link>
              ))}
            </nav>

            <form action={signOut} className="mt-3 border-t border-white/10 pt-3">
              <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-danger hover:bg-danger/10">
                <Icon name="logout" size={16} /> Logout
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
