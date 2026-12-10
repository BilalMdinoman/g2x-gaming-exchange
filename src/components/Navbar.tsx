"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { signOut } from "@/app/auth/actions";
import { Logo } from "@/components/Logo";
import { Icon } from "@/components/Icon";
import { useLiveNotifications } from "@/lib/useLiveNotifications";

const NAV_LINKS = [
  { href: "/arena", label: "G2X Arena" },
  { href: "/players", label: "Players" },
  { href: "/marketplace", label: "Marketplace" },
  { href: "/community", label: "Community" },
  { href: "/support", label: "Support" },
];

export function Navbar({
  isLoggedIn = false,
  displayName = null,
  isAdmin = false,
  avatarUrl = null,
  unreadCount = 0,
  userId = null,
  tournamentHubHref = null,
}: {
  isLoggedIn?: boolean;
  displayName?: string | null;
  isAdmin?: boolean;
  avatarUrl?: string | null;
  unreadCount?: number;
  userId?: string | null;
  tournamentHubHref?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [account, setAccount] = useState(false);
  const pathname = usePathname();
  // The admin dashboard uses its own left sidebar — hide the global navbar there.
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);
  const initial = (displayName ?? "U").charAt(0).toUpperCase();
  const { count: unread, toast, dismissToast } = useLiveNotifications(userId, unreadCount);
  const badge = unread > 9 ? "9+" : String(unread);
  const desktopNavLinks =
    isLoggedIn && tournamentHubHref
      ? [
          NAV_LINKS[0],
          { href: tournamentHubHref, label: "Tournament" },
          ...NAV_LINKS.slice(1),
        ]
      : NAV_LINKS;

  // Avatar chip — profile photo if set, else the initial.
  const Avatar = ({ size }: { size: string }) => (
    <span
      className={`flex ${size} items-center justify-center overflow-hidden rounded-full bg-gradient-to-b from-brand to-[#1741B6] font-bold text-white ring-1 ring-white/15`}
    >
      {avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
      ) : (
        initial
      )}
    </span>
  );

  // Admin dashboard has its own sidebar — no global navbar there.
  if (pathname === "/admin") return null;

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-navy/95 backdrop-blur">
      {/* Live toast popup — appears in the corner when a new notification arrives */}
      {toast && (
        <div className="fixed right-4 top-20 z-[100] w-[min(92vw,20rem)] animate-fade-up">
          <Link
            href={toast.link ?? "/dashboard/notifications"}
            onClick={dismissToast}
            className="flex items-start gap-3 rounded-2xl border border-brand/40 bg-card p-4 shadow-card ring-1 ring-brand/20"
          >
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand/15 text-brand-light">
              <Icon name="bell" size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-white">{toast.title}</span>
              {toast.body && (
                <span className="mt-0.5 block truncate text-xs text-slate-400">{toast.body}</span>
              )}
            </span>
            <button
              type="button"
              aria-label="Dismiss"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                dismissToast();
              }}
              className="shrink-0 text-white/40 hover:text-white"
            >
              <Icon name="close" size={16} />
            </button>
          </Link>
        </div>
      )}

      <nav className="container-content flex h-16 items-center justify-between gap-4">
        {/* Logo */}
        <Logo withTagline href="/" onClick={() => setOpen(false)} />

        {/* Desktop links — animated blue underline on hover / active */}
        <div className="hidden items-center gap-6 md:flex">
          {desktopNavLinks.map((l) => {
            const active = isActive(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`relative py-2 text-sm font-medium transition-colors after:absolute after:-bottom-0.5 after:left-0 after:h-0.5 after:rounded-full after:bg-brand-light after:transition-all after:duration-200 ${
                  active
                    ? "text-brand-light after:w-full"
                    : "text-white/70 hover:text-brand-light after:w-0 hover:after:w-full"
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </div>

        {/* Right side */}
        <div className="hidden items-center gap-4 md:flex">
          {isLoggedIn ? (
            <>
            {/* Notifications bell + unread badge */}
            <Link
              href="/dashboard/notifications"
              aria-label="Notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/80 transition hover:border-white/20 hover:text-brand-light"
            >
              <Icon name="bell" size={18} />
              {unread > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white ring-2 ring-navy">
                  {badge}
                </span>
              )}
            </Link>
            <div className="relative">
              {/* Account trigger */}
              <button
                type="button"
                onClick={() => setAccount((v) => !v)}
                className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1 pl-1 pr-2.5 transition hover:border-white/20 hover:bg-white/10"
              >
                <Avatar size="h-8 w-8 text-xs" />
                <span className="max-w-[120px] truncate text-sm font-medium text-white/90">
                  {displayName ?? "Account"}
                </span>
                <Icon
                  name="chevron-down"
                  size={16}
                  className={`text-white/50 transition-transform ${account ? "rotate-180" : ""}`}
                />
              </button>

              {account && (
                <>
                  {/* click-away backdrop */}
                  <button
                    type="button"
                    aria-hidden
                    tabIndex={-1}
                    onClick={() => setAccount(false)}
                    className="fixed inset-0 z-40 cursor-default"
                  />
                  <div className="absolute right-0 z-50 mt-2 w-56 overflow-hidden rounded-xl border border-white/10 bg-card shadow-card">
                    <div className="border-b border-white/10 px-4 py-3">
                      <p className="text-xs text-slate-400">Signed in as</p>
                      <p className="truncate text-sm font-semibold text-white">{displayName ?? "Account"}</p>
                    </div>
                    <div className="p-1.5">
                      <Link
                        href="/dashboard"
                        onClick={() => setAccount(false)}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-white/80 transition hover:bg-white/5 hover:text-white"
                      >
                        <Icon name="gamepad" size={16} className="text-brand-light" /> Dashboard
                      </Link>
                      {tournamentHubHref && (
                        <Link
                          href={tournamentHubHref}
                          onClick={() => setAccount(false)}
                          className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-white/80 transition hover:bg-white/5 hover:text-white"
                        >
                          <Icon name="trophy" size={16} className="text-brand-light" /> Tournament
                        </Link>
                      )}
                      <Link
                        href="/dashboard/notifications"
                        onClick={() => setAccount(false)}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-white/80 transition hover:bg-white/5 hover:text-white"
                      >
                        <Icon name="bell" size={16} className="text-brand-light" /> Notifications
                        {unread > 0 && (
                          <span className="ml-auto flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
                            {badge}
                          </span>
                        )}
                      </Link>
                      {isAdmin && (
                        <Link
                          href="/admin"
                          onClick={() => setAccount(false)}
                          className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-white/80 transition hover:bg-white/5 hover:text-white"
                        >
                          <Icon name="shield" size={16} className="text-brand-light" /> Admin
                        </Link>
                      )}
                      <Link
                        href="/messages"
                        onClick={() => setAccount(false)}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-white/80 transition hover:bg-white/5 hover:text-white"
                      >
                        <Icon name="chat" size={16} className="text-brand-light" /> Messages
                      </Link>
                      <Link
                        href="/dashboard/settings"
                        onClick={() => setAccount(false)}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-white/80 transition hover:bg-white/5 hover:text-white"
                      >
                        <Icon name="gear" size={16} className="text-brand-light" /> Settings
                      </Link>
                    </div>
                    <div className="border-t border-white/10 p-1.5">
                      <form action={signOut}>
                        <button className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-white/70 transition hover:bg-danger/10 hover:text-[#f87171]">
                          <Icon name="logout" size={16} /> Log out
                        </button>
                      </form>
                    </div>
                  </div>
                </>
              )}
            </div>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="text-sm font-medium text-white/80 transition-colors hover:text-brand-light"
              >
                Log In
              </Link>
              <Link href="/signup" className="btn-primary px-5 py-2.5">
                Create Account
              </Link>
            </>
          )}
        </div>

        {/* Mobile: notification bell (always visible, no need to open menu) + toggle */}
        <div className="flex items-center gap-2 md:hidden">
          {isLoggedIn && (
            <Link
              href="/dashboard/notifications"
              aria-label="Notifications"
              className="relative flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white"
            >
              <Icon name="bell" size={20} />
              {unread > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white ring-2 ring-navy">
                  {badge}
                </span>
              )}
            </Link>
          )}
          <button
            type="button"
            aria-label="Toggle menu"
            onClick={() => setOpen((v) => !v)}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white"
          >
            <Icon name={open ? "close" : "menu"} size={22} />
          </button>
        </div>
      </nav>

      {/* Mobile menu */}
      {open && (
        <div className="border-t border-white/10 bg-navy md:hidden">
          <div className="container-content flex flex-col py-3">
            {desktopNavLinks.map((l) => {
              const active = isActive(l.href);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-between py-3.5 pr-1 text-base font-medium"
                >
                  <span
                    className={`relative pb-1 transition-colors after:absolute after:-bottom-0 after:left-0 after:h-0.5 after:rounded-full after:bg-brand-light after:transition-all after:duration-200 ${
                      active
                        ? "text-brand-light after:w-full"
                        : "text-white/75 after:w-0"
                    }`}
                  >
                    {l.label}
                  </span>
                  <Icon
                    name="arrow-right"
                    size={16}
                    className={active ? "text-brand-light" : "text-white/25"}
                  />
                </Link>
              );
            })}

            <div className="mt-3 border-t border-white/10 pt-4">
              {isLoggedIn ? (
                <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/5">
                  {/* Account header */}
                  <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
                    <Avatar size="h-9 w-9 text-sm" />
                    <div className="min-w-0">
                      <p className="text-[11px] text-slate-400">Signed in as</p>
                      <p className="truncate text-sm font-semibold text-white">{displayName ?? "Account"}</p>
                    </div>
                  </div>
                  {/* Actions */}
                  <Link
                    href="/dashboard"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-white/85 transition hover:bg-white/5"
                  >
                    <Icon name="gamepad" size={18} className="text-brand-light" /> Dashboard
                  </Link>
                  {tournamentHubHref && (
                    <Link
                      href={tournamentHubHref}
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-3 border-t border-white/10 px-4 py-3 text-sm font-medium text-white/85 transition hover:bg-white/5"
                    >
                      <Icon name="trophy" size={18} className="text-brand-light" /> Tournament
                    </Link>
                  )}
                  <Link
                    href="/dashboard/notifications"
                    onClick={() => setOpen(false)}
                    className={`flex items-center gap-3 ${tournamentHubHref ? "" : "border-t border-white/10"} px-4 py-3 text-sm font-medium text-white/85 transition hover:bg-white/5`}
                  >
                    <Icon name="bell" size={18} className="text-brand-light" /> Notifications
                    {unread > 0 && (
                      <span className="ml-auto flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
                        {badge}
                      </span>
                    )}
                  </Link>
                  {isAdmin && (
                    <Link
                      href="/admin"
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-3 border-t border-white/10 px-4 py-3 text-sm font-medium text-white/85 transition hover:bg-white/5"
                    >
                      <Icon name="shield" size={18} className="text-brand-light" /> Admin
                    </Link>
                  )}
                  <Link
                    href="/messages"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-3 border-t border-white/10 px-4 py-3 text-sm font-medium text-white/85 transition hover:bg-white/5"
                  >
                    <Icon name="chat" size={18} className="text-brand-light" /> Messages
                  </Link>
                  <Link
                    href="/dashboard/settings"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-3 border-t border-white/10 px-4 py-3 text-sm font-medium text-white/85 transition hover:bg-white/5"
                  >
                    <Icon name="gear" size={18} className="text-brand-light" /> Settings
                  </Link>
                  <form action={signOut} className="border-t border-white/10">
                    <button className="flex w-full items-center gap-3 px-4 py-3 text-sm font-medium text-white/70 transition hover:bg-danger/10 hover:text-[#f87171]">
                      <Icon name="logout" size={18} /> Log out
                    </button>
                  </form>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <Link href="/login" onClick={() => setOpen(false)} className="btn-secondary w-full">
                    Log In
                  </Link>
                  <Link href="/signup" onClick={() => setOpen(false)} className="btn-primary w-full">
                    Create Account
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
