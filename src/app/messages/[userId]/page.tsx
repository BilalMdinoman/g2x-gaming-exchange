import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getThreadWith } from "@/lib/messages";
import { MessageThread } from "@/components/MessageThread";

export const dynamic = "force-dynamic";
export const metadata = { title: "Message · G2X" };

export default async function ThreadPage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?redirect=/messages/${userId}`);
  if (userId === user.id) redirect("/messages");

  const thread = await getThreadWith(userId);
  if (!thread || !thread.other) notFound();
  const name = thread.other.display_name || thread.other.username || "Player";

  return (
    <div className="min-h-[70vh] bg-surface">
      <div className="container-content max-w-2xl py-6">
        <MessageThread
          otherId={userId}
          otherName={name}
          otherAvatar={thread.other.avatar_url}
          currentUserId={user.id}
          conversationId={thread.conversationId}
          initial={thread.messages}
          canSend={thread.canSend}
          blockedByThem={thread.blockedByThem}
          iBlockedThem={thread.iBlockedThem}
          otherLastSeen={thread.otherLastSeen}
        />
      </div>
    </div>
  );
}
