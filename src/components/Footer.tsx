import Link from "next/link";
import { Logo } from "@/components/Logo";

const COLUMNS = [
  {
    title: "Compete",
    links: [
      { href: "/arena", label: "Tournaments" },
      { href: "/arena?status=live", label: "Live Competitions" },
      { href: "/players", label: "Players" },
      { href: "/community", label: "Community" },
      { href: "/announcements", label: "Announcements" },
    ],
  },
  {
    title: "Marketplace",
    links: [
      { href: "/marketplace", label: "Browse Accounts" },
      { href: "/sell", label: "Sell an Account" },
      { href: "/how-it-works", label: "How It Works" },
      { href: "/support", label: "Support" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/terms", label: "Terms of Service" },
      { href: "/privacy", label: "Privacy Policy" },
      { href: "/rules", label: "Marketplace Rules" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t border-white/5 bg-navy text-white/70">
      <div className="container-content grid grid-cols-2 gap-8 py-12 sm:grid-cols-2 md:grid-cols-4">
        <div className="col-span-2 md:col-span-1">
          <Logo withTagline href="/" />
          <p className="mt-3 max-w-xs text-sm text-white/60">
            A competitive gaming platform where players connect, compete, trade,
            and build their gaming identity — from tournaments and rankings to a
            trusted gaming marketplace.
          </p>
        </div>

        {COLUMNS.map((col) => (
          <div key={col.title}>
            <h4 className="text-sm font-semibold text-white">{col.title}</h4>
            <ul className="mt-3 space-y-2">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-white/60 transition hover:text-white">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t border-white/5">
        <div className="container-content flex flex-col items-center justify-between gap-2 py-6 text-xs text-white/50 sm:flex-row">
          <p>© {new Date().getFullYear()} G2X The Gaming Exchange. All rights reserved.</p>
          <p>Never send payment outside the platform&apos;s official instructions.</p>
        </div>
      </div>
    </footer>
  );
}
