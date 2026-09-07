import Link from "next/link";
import { requireSuperAdmin } from "@/lib/roles";
import { Icon, type IconName } from "@/components/Icon";

export const dynamic = "force-dynamic";
export const metadata = { title: "Content · G2X Admin" };

const MODULES: { title: string; desc: string; icon: IconName; href: string }[] = [
  { title: "Arena Hero", desc: "The main hero/banner on G2X Arena.", icon: "image", href: "/admin/homepage" },
  { title: "Player of the Month", desc: "Feature one standout player.", icon: "star", href: "/admin/featured-player" },
  { title: "Featured Tournaments", desc: "Choose which tournaments to showcase.", icon: "trophy", href: "/admin/content/featured-tournaments" },
  { title: "Featured Players", desc: "Showcase selected players.", icon: "users", href: "/admin/content/featured-players" },
  { title: "Upcoming Events", desc: "Public G2X events on the Arena.", icon: "calendar", href: "/admin/content/events" },
  { title: "Promotional Content", desc: "Banners and campaigns across the platform.", icon: "flag", href: "/admin/content/promotions" },
];

export default async function AdminContentPage() {
  await requireSuperAdmin();
  return (
    <div className="min-h-[70vh] bg-surface">
      <div className="border-b border-white/10 bg-navy">
        <div className="container-content py-6">
          <Link href="/admin" className="text-xs font-semibold text-brand-light hover:text-white">← Admin</Link>
          <h1 className="mt-2 font-display text-2xl font-bold text-white">Content</h1>
          <p className="mt-1 text-sm text-slate-400">Control what G2X features on the public Arena. Everything pulls from the real tournament and player data.</p>
        </div>
      </div>

      <div className="container-content py-8">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.map((m) => (
            <Link key={m.title} href={m.href} className="card group p-5 transition hover:border-brand/40">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand/15 text-brand-light">
                <Icon name={m.icon} size={20} />
              </span>
              <h2 className="mt-3 font-display text-base font-bold text-white">{m.title}</h2>
              <p className="mt-1 text-sm text-slate-400">{m.desc}</p>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-light">
                Manage <Icon name="arrow-right" size={12} />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
