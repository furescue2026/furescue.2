import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { ResidentNavbar } from "@/components/resident-navbar";
import { ResidentSidebar } from "@/components/resident-sidebar";
import { PresenceHeartbeat } from "@/components/presence-heartbeat";
import { readSession } from "@/lib/auth/session";
import { getResidentOverview } from "@/lib/resident/overview";

/**
 * Persistent chrome for every resident page. Kept in a layout so the sidebar
 * and navbar stay mounted while route-level loading skeletons swap only the
 * page content — the same behavior as the admin console.
 */
export default async function ResidentLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await readSession();
  if (!session) redirect("/login");
  if (session.role === "admin") redirect("/admin");

  const overview = await getResidentOverview(session.sub).catch(() => null);
  if (!overview) redirect("/login");

  const { user } = overview;

  return (
    <div className="min-h-dvh bg-[#f4f2ed]">
      <PresenceHeartbeat />
      <ResidentSidebar bordered />

      <ResidentNavbar
        user={{
          fullName: user.fullName,
          firstName: user.firstName,
          email: user.email,
          role: user.role,
          profilePhotoUrl: user.profilePhotoUrl,
        }}
        unreadNotifications={overview.unreadNotifications}
      />

      {children}
    </div>
  );
}
