import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { RescuerSettingsPanel } from "@/components/rescuer/rescuer-settings-panel";
import { authService, prisma } from "@furescue/core";
import { readSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Settings — FuRescue rescuers",
  description: "Update your rescuer profile and password.",
};

export const dynamic = "force-dynamic";

function memberSince(date: Date) {
  return new Intl.DateTimeFormat("en-PH", {
    month: "long",
    year: "numeric",
  }).format(date);
}

export default async function RescuerSettingsPage() {
  const session = await readSession();
  if (!session) redirect("/login");
  if (session.role === "admin") redirect("/admin");
  if (session.role !== "rescuer") redirect("/feed");

  const user = await authService.me(session.sub);
  const barangay =
    user.barangayId != null
      ? await prisma.barangay.findUnique({
          where: { id: user.barangayId },
          select: { name: true },
        })
      : null;

  return (
    <div className="mx-auto max-w-3xl pb-16">
      <RescuerSettingsPanel
        profile={{
          firstName: user.firstName,
          middleName: user.middleName,
          lastName: user.lastName,
          phoneNumber: user.phoneNumber,
          profilePhotoUrl: user.profilePhotoUrl,
        }}
        email={user.email}
        barangayName={barangay?.name ?? null}
        memberSince={memberSince(user.createdAt)}
      />
    </div>
  );
}
