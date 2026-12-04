"use client";

import { useState } from "react";

import { RescuerNavbar } from "@/components/rescuer/rescuer-navbar";
import { RescuerSidebar } from "@/components/rescuer/rescuer-sidebar";

interface RescuerShellProps {
  user: { fullName: string; email: string; profilePhotoUrl?: string | null };
  assignedCount: number;
  unreadMessages: number;
  unreadNotifications: number;
  children: React.ReactNode;
}

export function RescuerShell({
  user,
  assignedCount,
  unreadMessages,
  unreadNotifications,
  children,
}: RescuerShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-dvh w-full overflow-x-clip bg-gradient-to-br from-[#f2faf4] via-[#fbfefb] to-white">
      <RescuerSidebar
        mobileOpen={mobileOpen}
        assignedCount={assignedCount}
        unreadMessages={unreadMessages}
        onCloseMobile={() => setMobileOpen(false)}
      />

      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-ink/45 backdrop-blur-[2px] lg:hidden"
        />
      )}

      <div className="flex min-h-dvh w-full min-w-0 flex-col lg:pl-[236px]">
        <RescuerNavbar
          onOpenMobile={() => setMobileOpen(true)}
          user={user}
          unreadNotifications={unreadNotifications}
        />

        <main className="w-full min-w-0 max-w-full flex-1 overflow-x-clip p-4">
          {children}
        </main>
      </div>
    </div>
  );
}
