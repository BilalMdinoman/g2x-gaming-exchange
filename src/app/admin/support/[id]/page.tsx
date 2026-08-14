import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";
import { AdminSupportChat } from "@/components/AdminSupportChat";
import type { SupportMessage } from "@/app/support/chat-actions";
import { Icon } from "@/components/Icon";

export const dynamic = "force-dynamic";
export const metadata = { title: "Support chat" };

export default async function AdminChatPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { user } = await requireAdmin();
  const supabase = await createClient();

  const { data: chat } = await supabase
    .from("support_chats")
    .select("id, status, user:profiles!support_chats_user_id_fkey(id, display_name)")
    .eq("id", id)
    .maybeSingle();
  if (!chat) notFound();

  const { data: messages } = await supabase
    .from("support_messages")
    .select("id, sender, body, attachment_url, attachment_type, created_at")
    .eq("chat_id", id)
    .order("created_at", { ascending: true });

  /* eslint-disable @typescript-eslint/no-explicit-any */
  const customer = (chat as any).user;

  return (
    <div className="bg-surface min-h-[70vh]">
      <div className="border-b border-white/10 bg-navy text-white">
        <div className="container-content py-6">
          <Link href="/admin/support" className="inline-flex items-center gap-1 text-sm text-white/60 hover:text-brand-light">
            <Icon name="arrow-right" size={14} className="rotate-180" /> Back to support
          </Link>
          <h1 className="mt-2 text-xl font-bold">
            Chat with {customer?.display_name ?? "customer"}
          </h1>
          {customer?.id && (
            <Link href={`/seller/${customer.id}`} className="text-xs text-brand-light underline">
              View their profile
            </Link>
          )}
        </div>
      </div>

      <div className="container-content max-w-3xl py-6">
        <AdminSupportChat
          chatId={id}
          adminId={user.id}
          initialStatus={(chat as any).status}
          initialMessages={(messages ?? []) as SupportMessage[]}
        />
      </div>
    </div>
  );
}
