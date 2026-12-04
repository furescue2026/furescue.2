import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ResidentMessagesConsole } from "@/components/messages/resident-messages-console";
import { readSession } from "@/lib/auth/session";
import { getResidentOverview } from "@/lib/resident/overview";
import { getRecentChats } from "@/lib/resident/right-rail";

export const metadata: Metadata = {
  title: "Chats — FuRescue",
  description: "Your conversations with the FuRescue community.",
};

export const dynamic = "force-dynamic";

export default async function MessagesPage() {
  const session = await readSession();
  if (!session) redirect("/login");
  if (session.role === "admin") redirect("/admin/messaging");

  const overview = await getResidentOverview(session.sub).catch(() => null);
  if (!overview) redirect("/login");

  const { user } = overview;
  const chats = await getRecentChats(overview.actor, user.id, 100);

  return (
    <div className="lg:pl-[284px]">
      <div className="mx-auto flex h-[calc(100dvh-100px)] w-full max-w-[1180px] flex-col px-3 pb-6 pt-4 sm:px-4 lg:pt-5">
        <ResidentMessagesConsole
          currentUserId={user.id}
          initialChats={chats}
          viewerRole="community_user"
        />
      </div>
    </div>
  );
}
