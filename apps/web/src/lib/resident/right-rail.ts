import { messagingService, prisma, type Actor } from "@furescue/core";

import type {
  RightRailChat,
  RightRailPet,
} from "@/components/resident-right-rail";

export async function getAdoptablePets(): Promise<RightRailPet[]> {
  const pets = await prisma.animal.findMany({
    where: {
      deletedAt: null,
      listingStatus: "published",
      lifecycleStatus: "available",
    },
    orderBy: { createdAt: "desc" },
    take: 1,
    select: {
      id: true,
      animalCode: true,
      name: true,
      species: true,
      primaryPhotoUrl: true,
      media: {
        where: { mediaType: "photo" },
        orderBy: { sortOrder: "asc" },
        take: 1,
        select: { fileUrl: true },
      },
    },
  });

  return pets.map((pet) => ({
    id: pet.id,
    animalCode: pet.animalCode,
    name: pet.name,
    species: pet.species,
    image: pet.primaryPhotoUrl ?? pet.media[0]?.fileUrl ?? null,
  }));
}

function chatTime(iso: string) {
  const date = new Date(iso);
  const sameDay = date.toDateString() === new Date().toDateString();
  return new Intl.DateTimeFormat("en-PH", {
    ...(sameDay
      ? { hour: "numeric", minute: "2-digit" }
      : { month: "short", day: "numeric" }),
    timeZone: "Asia/Manila",
  }).format(date);
}

export async function getRecentChats(
  actor: Actor,
  userId: string,
  limit = 4,
): Promise<RightRailChat[]> {
  const conversations = await messagingService
    .listMyDirectThreads(actor)
    .catch(() => []);

  // One row per person: keep their most recent thread and fold unread counts.
  const byContact = new Map<string, RightRailChat>();

  for (const conversation of conversations) {
    const other = conversation.participants.find(
      (participant) => participant.userId !== userId,
    );
    const contactId = other?.userId ?? conversation.id;
    const existing = byContact.get(contactId);
    if (existing) {
      existing.unreadCount += conversation.unreadCount;
      continue;
    }

    const lastMessage = conversation.lastMessage;
    byContact.set(contactId, {
      id: conversation.id,
      contactId,
      name: other?.fullName ?? "FuRescue team",
      photo: other?.profilePhotoUrl ?? null,
      online: other?.isOnline ?? false,
      lastMessage: lastMessage
        ? lastMessage.body || "Sent an attachment"
        : "No messages yet",
      outgoing: lastMessage?.senderUserId === userId,
      timeLabel: lastMessage ? chatTime(lastMessage.sentAt) : "",
      unreadCount: conversation.unreadCount,
    });
  }

  return [...byContact.values()].slice(0, limit);
}
