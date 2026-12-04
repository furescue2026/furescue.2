import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ResidentMessagesConsole } from "@/components/messages/resident-messages-console";
import { readSession } from "@/lib/auth/session";
import { getResidentOverview } from "@/lib/resident/overview";
import { getRecentChats } from "@/lib/resident/right-rail";

export const metadata: Metadata = {
  title: "Chat — FuRescue rescuers",
  description: "Your conversations with residents and the FuRescue team.",
};

export const dynamic = "force-dynamic";

export default async function RescuerMessagesPage() {
  const session = await readSession();
  if (!session) redirect("/login");
  if (session.role === "admin") redirect("/admin");
  if (session.role !== "rescuer") redirect("/feed");

  const overview = await getResidentOverview(session.sub).catch(() => null);
  if (!overview) redirect("/login");

  const { user } = overview;
  const chats = await getRecentChats(overview.actor, user.id, 100);

  return (
    <div className="flex h-[calc(100dvh-8.5rem)] w-full flex-col pb-4">
      <ResidentMessagesConsole
        currentUserId={user.id}
        initialChats={chats}
        viewerRole="rescuer"
      />
    </div>
  );
}
