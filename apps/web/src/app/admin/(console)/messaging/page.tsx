import type { Metadata } from "next";
import { redirect } from "next/navigation";

import {
  authService,
  messagingService,
  type Actor,
} from "@furescue/core";

import { AdminSupabaseRealtime } from "@/components/admin/supabase-realtime";
import { MessagingConsole } from "@/components/admin/messaging/messaging-console";
import { readSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Chat — FuRescue admin",
  robots: { index: false, follow: false },
};

export default async function AdminMessagingPage({
  searchParams,
}: {
  searchParams: Promise<{ conversation?: string }>;
}) {
  const session = await readSession();
  if (!session || session.role !== "admin") redirect("/admin/login");

  const admin = await authService.me(session.sub);
  const actor: Actor = {
    userId: admin.id,
    role: admin.role,
    barangayId: admin.barangayId,
  };

  const [directConversations, counts, params] = await Promise.all([
    messagingService.listDirectThreadsForAdmin(actor),
    messagingService.getCounts(actor),
    searchParams,
  ]);

  return (
    <div className="w-full">
      <AdminSupabaseRealtime
        channelName="admin-realtime"
        tables={["conversations", "messages", "conversation_participants"]}
      />

      <MessagingConsole
        conversations={directConversations}
        counts={counts}
        currentUserId={admin.id}
        initialConversationId={params.conversation ?? null}
      />
    </div>
  );
}
