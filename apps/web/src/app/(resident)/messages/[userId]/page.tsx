import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { prisma } from "@furescue/core";
import { presenceFromLastSeen } from "@furescue/core";

import { DirectChat } from "@/components/messages/direct-chat";
import { readSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Direct message — FuRescue",
  description: "Message another FuRescue community member directly.",
};

export const dynamic = "force-dynamic";

interface DirectMessagePageProps {
  params: Promise<{ userId: string }>;
  searchParams: Promise<{ name?: string }>;
}

export default async function DirectMessagePage({
  params,
  searchParams,
}: DirectMessagePageProps) {
  const session = await readSession();
  if (!session) redirect("/login");
  if (session.role === "admin") redirect("/admin/messaging");

  const { userId } = await params;
  if (userId === session.sub) redirect("/feed");

  const [me, other] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.sub },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        profilePhotoUrl: true,
        role: { select: { roleName: true } },
      },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        profilePhotoUrl: true,
        lastSeenAt: true,
      },
    }),
  ]);

  if (!me) redirect("/login");
  if (!other) notFound();

  const params2 = await searchParams;
  const contactName =
    params2.name ??
    `${other.firstName} ${other.lastName}`.trim() ??
    "Community member";

  return (
    <div className="mx-auto w-full max-w-[720px] px-3 pb-6 pt-4 sm:px-4 lg:pl-[284px] lg:pr-4">
      <DirectChat
        currentUserId={me.id}
        contact={{
          id: other.id,
          name: contactName,
          photo: other.profilePhotoUrl,
          online: presenceFromLastSeen(other.lastSeenAt).isOnline,
        }}
      />
    </div>
  );
}
