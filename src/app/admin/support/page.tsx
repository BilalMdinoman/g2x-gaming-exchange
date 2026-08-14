import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Live Support" };

const STATUS_META: Record<string, { label: string; cls: string }> = {
  waiting_human: { label: "Waiting for you", cls: "bg-pending/15 text-pending" },
  live: { label: "Live", cls: "bg-success/15 text-success" },
  bot: { label: "With Aria (bot)", cls: "bg-white/10 text-slate-300" },
  closed: { label: "Closed", cls: "bg-white/5 text-slate-500" },
};

export default async function AdminSupportPage() {
  await requireAdmin();
  const supabase = await createClient();

  const { data: chats } = await supabase
    .from("support_chats")
    .select("id, status, updated_at, user:profiles!support_chats_user_id_fkey(display_name, avatar_url)")
    .order("updated_at", { ascending: false })
    .limit(60);

  /* eslint-disable @typescript-eslint/no-explicit-any */
  const rows = (chats ?? []) as any[];
  const active = rows.filter((c) => c.status !== "closed");
  const closed = rows.filter((c) => c.status === "closed");

  const Row = (c: any) => {
    const meta = STATUS_META[c.status] ?? STATUS_META.bot;
    const name = c.user?.display_name ?? "User";
    return (
      <Link
        key={c.id}
        href={`/admin/support/${c.id}`}
        className={`card flex items-center gap-3 p-4 transition hover:shadow-card-hover ${
          c.status === "waiting_human" ? "ring-2 ring-pending/40" : ""
        }`}
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-b from-brand to-[#1741B6] text-sm font-bold text-white">
          {c.user?.avatar_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.user.avatar_url} alt="" className="h-full w-full object-cover" />
          ) : (
            name.charAt(0).toUpperCase()
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-white">{name}</p>
          <p className="text-xs text-slate-500">{new Date(c.updated_at).toLocaleString()}</p>
        </div>
        <span className={`badge ${meta.cls}`}>{meta.label}</span>
      </Link>
    );
  };

  return (
    <div className="bg-surface min-h-[70vh]">
      <div className="border-b border-white/10 bg-navy text-white">
        <div className="container-content py-8">
          <span className="badge bg-white/10 text-white">Admin</span>
          <h1 className="mt-2 text-2xl font-bold">Live support</h1>
          <p className="mt-1 text-sm text-white/60">
            People chatting with the G2X assistant, and anyone waiting to talk to you.
          </p>
        </div>
      </div>

      <div className="container-content py-8">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-400">
          Active ({active.length})
        </h2>
        {active.length === 0 ? (
          <p className="text-sm text-slate-500">No active chats right now.</p>
        ) : (
          <div className="space-y-2">{active.map(Row)}</div>
        )}

        {closed.length > 0 && (
          <>
            <h2 className="mb-3 mt-8 text-sm font-semibold uppercase tracking-wide text-slate-400">
              Closed
            </h2>
            <div className="space-y-2 opacity-70">{closed.map(Row)}</div>
          </>
        )}
      </div>
    </div>
  );
}
