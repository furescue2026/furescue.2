import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { RescuerShell } from "@/components/rescuer/rescuer-shell";
import { ChatDockProvider } from "@/components/messages/chat-dock";
import { PresenceHeartbeat } from "@/components/presence-heartbeat";
import { ToastProvider } from "@/components/ui/toast";
import { authService, rescuesService, type Actor } from "@furescue/core";
import { readSession } from "@/lib/auth/session";

export default async function RescuerLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await readSession();
  if (!session) redirect("/login");
  if (session.role === "admin") redirect("/admin");
  if (session.role !== "rescuer") redirect("/feed");

  let user;
  try {
    user = await authService.me(session.sub);
  } catch {
    redirect("/login");
  }

  const actor: Actor = {
    userId: user.id,
    role: user.role,
    barangayId: user.barangayId,
  };

  const nav = await rescuesService.rescuerNav(actor).catch(() => ({
    assignedCount: 0,
    unreadMessages: 0,
    unreadNotifications: 0,
  }));

  return (
    <RescuerShell
      user={{
        fullName: user.fullName,
        email: user.email,
        profilePhotoUrl: user.profilePhotoUrl,
      }}
      assignedCount={nav.assignedCount}
      unreadMessages={nav.unreadMessages}
      unreadNotifications={nav.unreadNotifications}
    >
      <ChatDockProvider currentUserId={user.id} dockClassName="right-4">
        <PresenceHeartbeat />
        <ToastProvider>{children}</ToastProvider>
      </ChatDockProvider>
    </RescuerShell>
  );
}
