import { prisma } from "../../db/prisma.ts";
import { writeAuditLog } from "../../shared/audit.ts";
import { requireActor, requireRole } from "../../shared/authz.ts";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../shared/errors.ts";
import { normalizePagination } from "../../shared/pagination.ts";
import type { Actor, Paginated } from "../../shared/types.ts";
import { notificationsService } from "../notifications/notifications.service.ts";
import { MessagingRepository, messagingRepository } from "./messaging.repository.ts";
import { presenceFromLastSeen, typingFromLastTyped } from "./messaging.types.ts";
import type {
  ConversationDetailRow,
  ConversationDetailWithRelations,
  ConversationListRow,
  ConversationStatusValue,
  ConversationWithRelations,
  ListMessagingNotificationsQuery,
  ListMessagingQuery,
  MessagingContextRow,
  MessagingCounts,
  MessagingMessageRow,
  MessagingNotificationRow,
  MessagingParticipantRow,
  NotificationCounts,
  NotificationWithRelations,
  ParticipantCandidateRow,
  ResidentContactRow,
} from "./messaging.types.ts";

function humanize(value: string): string {
  return value.replaceAll("_", " ");
}

function fullName(user: { firstName: string; lastName: string }): string {
  return `${user.firstName} ${user.lastName}`.trim();
}

function toParticipant(
  participant: ConversationWithRelations["participants"][number],
): MessagingParticipantRow {
  return {
    userId: participant.userId,
    fullName: fullName(participant.user),
    email: participant.user.email,
    phoneNumber: participant.user.phoneNumber,
    profilePhotoUrl: participant.user.profilePhotoUrl,
    role: participant.user.role.roleName,
    lastReadAt: participant.lastReadAt?.toISOString() ?? null,
    ...presenceFromLastSeen(participant.user.lastSeenAt),
    ...typingFromLastTyped(participant.typingAt),
  };
}

function toMessage(
  message:
    | ConversationWithRelations["messages"][number]
    | ConversationDetailWithRelations["messages"][number],
): MessagingMessageRow {
  return {
    id: message.id,
    conversationId: message.conversationId,
    senderUserId: message.senderUserId,
    senderName: fullName(message.sender),
    senderProfilePhotoUrl: message.sender.profilePhotoUrl,
    senderRole: message.sender.role.roleName,
    body: message.messageBody,
    attachmentUrl: message.attachmentUrl,
    sentAt: message.sentAt.toISOString(),
    isDeleted: message.isDeleted,
    seen: false,
  };
}

/** Marks the viewer's messages seen once every other participant has read them. */
function withSeenStatus(
  messages: MessagingMessageRow[],
  conversation: ConversationDetailWithRelations,
  userId: string,
): MessagingMessageRow[] {
  const others = conversation.participants.filter(
    (participant) => participant.userId !== userId,
  );
  if (others.length === 0) return messages;
  const fullyReadAt = Math.min(
    ...others.map((participant) => participant.lastReadAt?.getTime() ?? Infinity),
  );
  if (!Number.isFinite(fullyReadAt)) return messages;

  return messages.map((message) =>
    message.senderUserId === userId &&
    new Date(message.sentAt).getTime() <= fullyReadAt
      ? { ...message, seen: true }
      : message,
  );
}

/** Drops messages the viewer deleted only for themselves. */
function visibleMessages(
  messages: ConversationDetailWithRelations["messages"],
  userId: string,
): ConversationDetailWithRelations["messages"] {
  return messages.filter(
    (message) => !message.deletions.some((deletion) => deletion.userId === userId),
  );
}

function toNotification(
  notification: NotificationWithRelations,
): MessagingNotificationRow {
  return {
    id: notification.id,
    type: notification.notificationType,
    title: notification.title,
    body: notification.body,
    recipientUserId: notification.recipientUserId,
    recipientName: fullName(notification.recipient),
    recipientEmail: notification.recipient.email,
    recipientRole: notification.recipient.role.roleName,
    channel: notification.channel,
    isRead: notification.isRead,
    readAt: notification.readAt?.toISOString() ?? null,
    sentAt: notification.sentAt.toISOString(),
    referenceType: notification.referenceType,
    referenceId: notification.referenceId,
  };
}

function generalContext(conversation: {
  contextType: "report" | "adoption_request" | "general";
  subject: string | null;
}): MessagingContextRow {
  return {
    kind: conversation.contextType,
    code: null,
    title: "General inquiry",
    subtitle: conversation.subject,
    href: null,
  };
}

export class MessagingService {
  constructor(private readonly repo: MessagingRepository = messagingRepository) {}

  /** Records activity so chats can show this person as active. */
  async heartbeat(actor?: Actor) {
    const current = requireActor(actor);
    await this.repo.touchUserPresence(current.userId);
    return { lastSeenAt: new Date().toISOString() };
  }

  /** Marks the person as typing in a direct thread for the next few seconds. */
  async setTyping(id: string, actor?: Actor) {
    const current = requireRole(actor, "rescuer", "community_user");
    const conversation = await this.repo.findStateById(id);
    if (
      !conversation ||
      !conversation.participants.some(
        (participant) => participant.userId === current.userId,
      )
    ) {
      throw new NotFoundError("Conversation");
    }
    await this.repo.touchTyping(id, current.userId);
    return { id };
  }

  private async contexts(conversations: ConversationWithRelations[]) {
    const reportIds = conversations
      .filter(
        (conversation) =>
          conversation.contextType === "report" && conversation.contextId,
      )
      .map((conversation) => conversation.contextId!) as string[];
    const adoptionIds = conversations
      .filter(
        (conversation) =>
          conversation.contextType === "adoption_request" && conversation.contextId,
      )
      .map((conversation) => conversation.contextId!) as string[];

    const [reports, adoptions] = await Promise.all([
      reportIds.length
        ? prisma.report.findMany({
            where: { id: { in: reportIds } },
            select: {
              id: true,
              reportCode: true,
              status: true,
              locationLandmark: true,
            },
          })
        : [],
      adoptionIds.length
        ? prisma.adoptionRequest.findMany({
            where: { id: { in: adoptionIds } },
            select: {
              id: true,
              requestCode: true,
              status: true,
              animal: { select: { name: true, animalCode: true } },
            },
          })
        : [],
    ]);

    const map = new Map<string, MessagingContextRow>();
    for (const report of reports) {
      map.set(`report:${report.id}`, {
        kind: "report",
        code: report.reportCode,
        title: report.locationLandmark ?? "Reported animal",
        subtitle: humanize(report.status),
        href: `/admin/reports?q=${encodeURIComponent(report.reportCode)}`,
      });
    }
    for (const adoption of adoptions) {
      map.set(`adoption_request:${adoption.id}`, {
        kind: "adoption_request",
        code: adoption.requestCode,
        title: adoption.animal.name?.trim() || adoption.animal.animalCode,
        subtitle: humanize(adoption.status),
        href: `/admin/adoptions?q=${encodeURIComponent(adoption.requestCode)}`,
      });
    }
    return map;
  }

  private async decorate(
    conversations: ConversationWithRelations[],
    actor: Actor,
  ): Promise<ConversationListRow[]> {
    const contextMap = await this.contexts(conversations);

    // One batched read instead of a count query per conversation.
    const lastReadByConversation = new Map<string, Date | null>();
    for (const conversation of conversations) {
      const mine = conversation.participants.find(
        (participant) => participant.userId === actor.userId,
      );
      lastReadByConversation.set(conversation.id, mine?.lastReadAt ?? null);
    }
    const cutoffs = [...lastReadByConversation.values()].filter(
      (value): value is Date => value !== null,
    );
    const everyConversationRead =
      cutoffs.length === lastReadByConversation.size && cutoffs.length > 0;
    const earliestCutoff = everyConversationRead
      ? new Date(Math.min(...cutoffs.map((value) => value.getTime())))
      : null;

    const unreadMessages = await this.repo.countUnreadBatch(
      conversations.map((conversation) => conversation.id),
      actor.userId,
      earliestCutoff,
    );
    const unreadByConversation = new Map<string, number>();
    for (const message of unreadMessages) {
      const since = lastReadByConversation.get(message.conversationId) ?? null;
      if (since && message.sentAt <= since) continue;
      unreadByConversation.set(
        message.conversationId,
        (unreadByConversation.get(message.conversationId) ?? 0) + 1,
      );
    }

    return conversations.map((conversation) => {
      const lastMessage = conversation.messages[0]
        ? toMessage(conversation.messages[0])
        : null;

      return {
        id: conversation.id,
        contextType: conversation.contextType,
        contextId: conversation.contextId,
        subject: conversation.subject,
        status: conversation.status,
        createdAt: conversation.createdAt.toISOString(),
        updatedAt: conversation.updatedAt.toISOString(),
        assignee: conversation.assignee
          ? {
              userId: conversation.assignee.id,
              fullName: fullName(conversation.assignee),
            }
          : null,
        participants: conversation.participants.map(toParticipant),
        lastMessage,
        messageCount: conversation._count.messages,
        unreadCount: unreadByConversation.get(conversation.id) ?? 0,
        needsReply: Boolean(lastMessage && lastMessage.senderUserId !== actor.userId),
        context:
          contextMap.get(`${conversation.contextType}:${conversation.contextId}`) ??
          generalContext(conversation),
      };
    });
  }

  async list(
    query: ListMessagingQuery,
    actor?: Actor,
  ): Promise<Paginated<ConversationListRow>> {
    requireRole(actor, "admin");
    const pagination = normalizePagination(query);
    const page = await this.repo.list(query, pagination);
    return { items: await this.decorate(page.items, actor!), meta: page.meta };
  }

  /** Direct threads this admin is part of; other people's chats stay private. */
  async listDirectThreadsForAdmin(actor?: Actor): Promise<ConversationListRow[]> {
    const current = requireRole(actor, "admin");
    const conversations = await this.repo.listDirectThreads(current.userId);
    return this.decorate(conversations, current);
  }

  /**
   * The signed-in person's direct threads with their latest message, so the
   * mobile chat list can preview and order contacts by recent activity.
   */
  async listMyDirectThreads(actor?: Actor): Promise<ConversationListRow[]> {
    const current = requireActor(actor);
    const conversations = await this.repo.listDirectForUser(current.userId);
    return this.decorate(conversations, current);
  }

  async getById(id: string, actor?: Actor): Promise<ConversationDetailRow> {
    const current = requireRole(actor, "admin");
    const conversation = await this.repo.getById(id);
    const isDirect = conversation.contextType === "general" && conversation.subject === null;
    if (
      isDirect &&
      !conversation.participants.some(
        (participant) => participant.userId === current.userId,
      )
    ) {
      throw new NotFoundError("Conversation");
    }
    const [row] = await this.decorate([conversation], current);
    const messages = visibleMessages(conversation.messages, current.userId).map(
      toMessage,
    );
    return {
      ...row!,
      messages: withSeenStatus(messages, conversation, current.userId),
    };
  }

  async searchMessageCandidates(q: string, actor?: Actor) {
    const current = requireRole(actor, "admin");
    const users = await this.repo.searchUsers(q, [current.userId]);
    return users.map<ParticipantCandidateRow>((user) => ({
      userId: user.id,
      fullName: fullName(user),
      email: user.email,
      profilePhotoUrl: user.profilePhotoUrl,
      role: user.role.roleName,
    }));
  }

  /**
   * Starts a person-to-person conversation with the selected user. If an open
   * direct thread already exists it is reused, the same way a messaging app
   * keeps one thread per person.
   */
  async startConversation(
    input: { userId: string; body: string },
    actor?: Actor,
  ): Promise<ConversationDetailRow> {
    const current = requireRole(actor, "admin");
    if (input.userId === current.userId) {
      throw new ConflictError("Choose someone else to message");
    }
    return this.startDirect(current, input.userId, input.body);
  }

  /**
   * A rescuer may message the dispatcher who assigned their work and the
   * reporters of reports assigned to them. The thread is reused per person.
   */
  async startRescuerConversation(
    input: { userId: string; body: string },
    actor?: Actor,
  ): Promise<ConversationDetailRow> {
    const current = requireRole(actor, "rescuer");
    if (input.userId === current.userId) {
      throw new ConflictError("Choose someone else to message");
    }
    await this.assertRescuerCanMessage(current, input.userId);
    return this.startDirect(current, input.userId, input.body);
  }

  /**
   * A resident may message the City Vet team and the rescuer assigned to any
   * of their own reports.
   */
  async startResidentConversation(
    input: { userId: string; body: string },
    actor?: Actor,
  ): Promise<ConversationDetailRow> {
    const current = requireRole(actor, "community_user");
    if (input.userId === current.userId) {
      throw new ConflictError("Choose someone else to message");
    }
    await this.assertResidentCanMessage(current, input.userId);
    return this.startDirect(current, input.userId, input.body);
  }

  /** Existing direct thread with one contact, or null before the first message. */
  async getRescuerDirect(
    userId: string,
    actor?: Actor,
    options: { markRead?: boolean } = {},
  ): Promise<ConversationDetailRow | null> {
    const current = requireRole(actor, "rescuer");
    if (userId === current.userId) {
      throw new ConflictError("Choose someone else to message");
    }
    // An existing thread stays reachable even after the assignment or listing
    // that first connected the two people is gone.
    if (await this.repo.findDirectConversation(current.userId, userId)) {
      return this.getDirectThread(current, userId, options.markRead !== false);
    }
    await this.assertRescuerCanMessage(current, userId);

    return this.getDirectThread(current, userId, options.markRead !== false);
  }

  /** Resident: existing direct thread with an admin or an assigned rescuer. */
  async getResidentDirect(
    userId: string,
    actor?: Actor,
    options: { markRead?: boolean } = {},
  ): Promise<ConversationDetailRow | null> {
    const current = requireRole(actor, "community_user");
    if (userId === current.userId) {
      throw new ConflictError("Choose someone else to message");
    }
    // A thread started from the community feed must stay readable on the
    // resident's side, even if no report links the two people yet.
    if (await this.repo.findDirectConversation(current.userId, userId)) {
      return this.getDirectThread(current, userId, options.markRead !== false);
    }
    await this.assertResidentCanMessage(current, userId);

    return this.getDirectThread(current, userId, options.markRead !== false);
  }

  private async getDirectThread(
    current: Actor,
    userId: string,
    markRead = true,
  ): Promise<ConversationDetailRow | null> {
    const existing = await this.repo.findDirectConversation(
      current.userId,
      userId,
    );
    if (!existing) return null;

    const conversation = await this.repo.getById(existing.id);
    const mine = conversation.participants.find(
      (participant) => participant.userId === current.userId,
    );
    const latest = conversation.messages[conversation.messages.length - 1];
    if (
      markRead &&
      latest &&
      latest.senderUserId !== current.userId &&
      (!mine?.lastReadAt || latest.sentAt > mine.lastReadAt)
    ) {
      await this.repo.upsertParticipantRead(
        conversation.id,
        current.userId,
        latest.sentAt,
      );
    }

    const [row] = await this.decorate([conversation], current);
    const messages = visibleMessages(conversation.messages, current.userId).map(
      toMessage,
    );
    return {
      ...row!,
      messages: withSeenStatus(messages, conversation, current.userId),
    };
  }

  /** Reply inside a thread the rescuer is already part of. */
  async sendAsRescuer(
    id: string,
    input: { body: string; attachmentUrl?: string },
    actor?: Actor,
  ) {
    const current = requireRole(actor, "rescuer");
    return this.sendInThread(current, id, input);
  }

  /** Reply inside a thread the resident is already part of. */
  async sendAsResident(
    id: string,
    input: { body: string; attachmentUrl?: string },
    actor?: Actor,
  ) {
    const current = requireRole(actor, "community_user");
    return this.sendInThread(current, id, input);
  }

  private async sendInThread(
    current: Actor,
    id: string,
    input: { body: string; attachmentUrl?: string },
  ) {
    const conversation = await this.repo.findStateById(id);
    if (!conversation) throw new NotFoundError("Conversation");
    const isParticipant = conversation.participants.some(
      (participant) => participant.userId === current.userId,
    );
    if (!isParticipant) throw new NotFoundError("Conversation");
    if (conversation.status === "closed") {
      throw new ConflictError("This conversation is closed");
    }

    const message = await this.repo.createMessage(
      id,
      current.userId,
      input.body,
      input.attachmentUrl,
    );

    const recipients = conversation.participants.filter(
      (participant) => participant.userId !== current.userId,
    );
    // Notifications are best-effort and must not delay the send.
    void Promise.all(
      recipients.map((participant) =>
        notificationsService.notify({
          recipientUserId: participant.userId,
          notificationType: "new_message",
          title: "New message from FuRescue",
          body: input.body.slice(0, 200),
          referenceType: "conversation",
          referenceId: id,
        }),
      ),
    ).catch(() => {});

    return toMessage(message);
  }

  /**
   * People a resident can chat with: the City Vet team (admins) plus the
   * rescuers assigned to the resident's reports.
   */
  async listResidentContacts(actor?: Actor): Promise<ResidentContactRow[]> {
    const current = requireRole(actor, "community_user");

    const [admins, operations] = await Promise.all([
      prisma.user.findMany({
        where: {
          deletedAt: null,
          accountStatus: "active",
          role: { roleName: "admin" },
        },
        orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
        select: {
          id: true,
          firstName: true,
          lastName: true,
          profilePhotoUrl: true,
          lastSeenAt: true,
        },
      }),
      prisma.rescueOperation.findMany({
        where: {
          report: { reporterUserId: current.userId, deletedAt: null },
        },
        orderBy: { assignedAt: "desc" },
        select: {
          rescuer: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              profilePhotoUrl: true,
              lastSeenAt: true,
            },
          },
          report: { select: { reportCode: true } },
        },
      }),
    ]);

    const contacts = new Map<string, ResidentContactRow>();

    for (const admin of admins) {
      contacts.set(admin.id, {
        userId: admin.id,
        fullName: fullName(admin),
        role: "admin",
        profilePhotoUrl: admin.profilePhotoUrl,
        reportCodes: [],
        ...presenceFromLastSeen(admin.lastSeenAt),
      });
    }

    for (const operation of operations) {
      const rescuer = operation.rescuer;
      if (!rescuer) continue;

      const existing = contacts.get(rescuer.id);
      if (existing) {
        if (!existing.reportCodes.includes(operation.report.reportCode)) {
          existing.reportCodes.push(operation.report.reportCode);
        }
        continue;
      }

      contacts.set(rescuer.id, {
        userId: rescuer.id,
        fullName: fullName(rescuer),
        role: "rescuer",
        profilePhotoUrl: rescuer.profilePhotoUrl,
        reportCodes: [operation.report.reportCode],
        ...presenceFromLastSeen(rescuer.lastSeenAt),
      });
    }

    return [...contacts.values()];
  }

  /**
   * People a rescuer can chat with directly: every City Vet admin plus the
   * reporters of reports assigned to them, so both sides can reach each other.
   */
  async listRescuerContacts(actor?: Actor): Promise<ResidentContactRow[]> {
    const current = requireRole(actor, "rescuer");

    const [admins, operations] = await Promise.all([
      prisma.user.findMany({
        where: {
          deletedAt: null,
          accountStatus: "active",
          role: { roleName: "admin" },
        },
        orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
        select: {
          id: true,
          firstName: true,
          lastName: true,
          profilePhotoUrl: true,
          lastSeenAt: true,
        },
      }),
      prisma.rescueOperation.findMany({
        where: {
          rescuerUserId: current.userId,
          report: { deletedAt: null, reporterUserId: { not: null } },
        },
        orderBy: { assignedAt: "desc" },
        select: {
          report: {
            select: {
              reportCode: true,
              reporter: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  profilePhotoUrl: true,
                  lastSeenAt: true,
                },
              },
            },
          },
        },
      }),
    ]);

    const contacts = new Map<string, ResidentContactRow>();

    for (const admin of admins) {
      contacts.set(admin.id, {
        userId: admin.id,
        fullName: fullName(admin),
        role: "admin",
        profilePhotoUrl: admin.profilePhotoUrl,
        reportCodes: [],
        ...presenceFromLastSeen(admin.lastSeenAt),
      });
    }

    for (const operation of operations) {
      const reporter = operation.report.reporter;
      if (!reporter) continue;

      const existing = contacts.get(reporter.id);
      if (existing) {
        if (!existing.reportCodes.includes(operation.report.reportCode)) {
          existing.reportCodes.push(operation.report.reportCode);
        }
        continue;
      }

      contacts.set(reporter.id, {
        userId: reporter.id,
        fullName: fullName(reporter),
        role: "community_user",
        profilePhotoUrl: reporter.profilePhotoUrl,
        reportCodes: [operation.report.reportCode],
        ...presenceFromLastSeen(reporter.lastSeenAt),
      });
    }

    return [...contacts.values()];
  }

  private async assertRescuerCanMessage(current: Actor, userId: string) {
    const target = await prisma.user.findFirst({
      where: { id: userId, deletedAt: null, accountStatus: "active" },
      select: { role: { select: { roleName: true } } },
    });
    if (!target) throw new NotFoundError("Person");
    // Every rescuer can message the City Vet team directly.
    if (target.role.roleName === "admin") return;

    const [operation, publishedPoster] = await Promise.all([
      prisma.rescueOperation.findFirst({
        where: {
          rescuerUserId: current.userId,
          report: { deletedAt: null },
          OR: [
            { assignedBy: userId },
            { report: { reporterUserId: userId } },
          ],
        },
        select: { id: true },
      }),
      // The community feed lets a rescuer ask a pet's poster about a listing.
      prisma.animal.findFirst({
        where: {
          postedByUserId: userId,
          listingStatus: "published",
          deletedAt: null,
        },
        select: { id: true },
      }),
    ]);

    if (!operation && !publishedPoster) {
      throw new ConflictError(
        "You can only message your dispatcher, a reporter from your assignments, or a pet's poster",
      );
    }
  }

  private async assertResidentCanMessage(current: Actor, userId: string) {
    const target = await prisma.user.findFirst({
      where: { id: userId, deletedAt: null, accountStatus: "active" },
      select: { role: { select: { roleName: true } } },
    });
    if (!target) throw new NotFoundError("Person");
    if (target.role.roleName === "admin") return;

    const [assigned, publishedPoster] = await Promise.all([
      prisma.rescueOperation.findFirst({
        where: {
          rescuerUserId: userId,
          report: { reporterUserId: current.userId, deletedAt: null },
        },
        select: { id: true },
      }),
      // The community feed lets a resident ask a pet's poster about a listing.
      prisma.animal.findFirst({
        where: {
          postedByUserId: userId,
          listingStatus: "published",
          deletedAt: null,
        },
        select: { id: true },
      }),
    ]);

    if (!assigned && !publishedPoster) {
      throw new ConflictError(
        "You can only message the City Vet team, the rescuer assigned to your report, or a pet's poster",
      );
    }
  }

  private async startDirect(
    current: Actor,
    userId: string,
    body: string,
  ): Promise<ConversationDetailRow> {
    const user = await prisma.user.findFirst({
      where: { id: userId, deletedAt: null, accountStatus: "active" },
      select: { id: true, firstName: true, lastName: true },
    });
    if (!user) throw new NotFoundError("Person");

    const existing = await this.repo.findDirectConversation(
      current.userId,
      userId,
    );

    let conversationId: string;
    if (existing) {
      conversationId = existing.id;
      if (existing.status === "closed") {
        await this.repo.updateStatus(existing.id, "open");
      }
      await this.repo.createMessage(existing.id, current.userId, body);
    } else {
      const created = await this.repo.createConversation(
        current.userId,
        userId,
        body,
      );
      conversationId = created.id;
      await prisma.$transaction((tx) =>
        writeAuditLog(tx, {
          userId: current.userId,
          action: "start_conversation",
          entityType: "conversation",
          entityId: conversationId,
          newValue: { userId },
        }),
      );
    }

    await notificationsService.notify({
      recipientUserId: userId,
      notificationType: "new_message",
      title: "New message from FuRescue",
      body: body.slice(0, 200),
      referenceType: "conversation",
      referenceId: conversationId,
    });

    const conversation = await this.repo.getById(conversationId);
    const [row] = await this.decorate([conversation], current);
    const messages = visibleMessages(conversation.messages, current.userId).map(
      toMessage,
    );
    return {
      ...row!,
      messages: withSeenStatus(messages, conversation, current.userId),
    };
  }

  async markRead(id: string, actor?: Actor) {
    const current = requireRole(actor, "admin");
    const conversation = await this.repo.getById(id);
    const latest = conversation.messages[conversation.messages.length - 1];
    await this.repo.upsertParticipantRead(
      id,
      current.userId,
      latest?.sentAt,
    );
    return { id };
  }

  /** Cheap direct-thread marker so the SSE stream only fetches on real changes. */
  async getDirectMarker(contactUserId: string, actor?: Actor) {
    const current = requireRole(actor, "rescuer", "community_user");
    return this.repo.directThreadMarker(current.userId, contactUserId);
  }

  async send(
    id: string,
    input: { body: string; attachmentUrl?: string },
    actor?: Actor,
  ) {
    const current = requireRole(actor, "admin");
    const conversation = await this.repo.findStateById(id);
    if (!conversation) throw new NotFoundError("Conversation");
    if (conversation.status === "closed") {
      throw new ConflictError("Reopen this conversation before replying");
    }

    const message = await this.repo.createMessage(
      id,
      current.userId,
      input.body,
      input.attachmentUrl,
    );

    const recipients = conversation.participants.filter(
      (participant) => participant.userId !== current.userId,
    );
    // Notifications are best-effort and must not delay the send.
    void Promise.all(
      recipients.map((participant) =>
        notificationsService.notify({
          recipientUserId: participant.userId,
          notificationType: "new_message",
          title: "New message from FuRescue",
          body: input.body.slice(0, 200),
          referenceType: "conversation",
          referenceId: id,
        }),
      ),
    ).catch(() => {});

    return toMessage(message);
  }

  async setStatus(id: string, status: ConversationStatusValue, actor?: Actor) {
    const current = requireRole(actor, "admin");
    const conversation = await this.repo.getById(id);

    await prisma.$transaction(async (tx) => {
      await this.repo.updateStatus(id, status, tx);
      await writeAuditLog(tx, {
        userId: current.userId,
        action: status === "closed" ? "close_conversation" : "reopen_conversation",
        entityType: "conversation",
        entityId: id,
        oldValue: { status: conversation.status },
        newValue: { status },
      });
    });

    return { id, status };
  }

  async assign(id: string, userId: string | null, actor?: Actor) {
    const current = requireRole(actor, "admin");
    const conversation = await this.repo.getById(id);

    if (userId) {
      const user = await prisma.user.findFirst({
        where: {
          id: userId,
          deletedAt: null,
          accountStatus: "active",
          role: { roleName: "admin" },
        },
        select: { id: true },
      });
      if (!user) throw new NotFoundError("Admin");
    }

    await prisma.$transaction(async (tx) => {
      await this.repo.assign(id, userId, tx);
      await writeAuditLog(tx, {
        userId: current.userId,
        action: userId ? "assign_conversation" : "unassign_conversation",
        entityType: "conversation",
        entityId: id,
        oldValue: { assignedToUserId: conversation.assignedToUserId },
        newValue: { assignedToUserId: userId },
      });
    });

    return { id, assignedToUserId: userId };
  }

  async addParticipant(id: string, userId: string, actor?: Actor) {
    const current = requireRole(actor, "admin");
    const conversation = await this.repo.getById(id);

    if (conversation.participants.some((participant) => participant.userId === userId)) {
      throw new ConflictError("This person is already in the conversation");
    }

    const user = await prisma.user.findFirst({
      where: { id: userId, deletedAt: null, accountStatus: "active" },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        profilePhotoUrl: true,
        role: { select: { roleName: true } },
      },
    });
    if (!user) throw new NotFoundError("Person");

    await prisma.$transaction(async (tx) => {
      await this.repo.addParticipant(id, userId, tx);
      await writeAuditLog(tx, {
        userId: current.userId,
        action: "add_participant",
        entityType: "conversation",
        entityId: id,
        newValue: { userId },
      });
      await tx.conversation.update({
        where: { id },
        data: { updatedAt: new Date() },
      });
    });

    await notificationsService.notify({
      recipientUserId: userId,
      notificationType: "new_message",
      title: "You were added to a FuRescue conversation",
      body: conversation.subject ?? "A staff member added you to a conversation.",
      referenceType: "conversation",
      referenceId: id,
    });

    return {
      userId: user.id,
      fullName: fullName(user),
      email: user.email,
      profilePhotoUrl: user.profilePhotoUrl,
      role: user.role.roleName,
    };
  }

  async removeParticipant(id: string, userId: string, actor?: Actor) {
    const current = requireRole(actor, "admin");
    const conversation = await this.repo.getById(id);
    const target = conversation.participants.find(
      (participant) => participant.userId === userId,
    );
    if (!target) throw new NotFoundError("Participant");

    const admins = conversation.participants.filter(
      (participant) => participant.user.role.roleName === "admin",
    );
    if (target.user.role.roleName === "admin" && admins.length <= 1) {
      throw new ConflictError("A conversation needs at least one admin");
    }

    await prisma.$transaction(async (tx) => {
      await this.repo.removeParticipant(id, userId, tx);
      await writeAuditLog(tx, {
        userId: current.userId,
        action: "remove_participant",
        entityType: "conversation",
        entityId: id,
        oldValue: { userId },
      });
    });

    return { userId };
  }

  async deleteMessage(messageId: string, actor?: Actor) {
    const current = requireActor(actor);
    const message = await this.repo.getMessage(messageId);
    if (!message) throw new NotFoundError("Message");
    if (message.isDeleted) {
      return { id: messageId, conversationId: message.conversationId };
    }

    // Admins may remove any message; rescuers only their own.
    if (current.role !== "admin") {
      if (message.senderUserId !== current.userId) {
        throw new ForbiddenError(
          "You can only delete your own messages for everyone",
        );
      }
      await this.assertParticipant(message.conversationId, current.userId);
    }

    await prisma.$transaction(async (tx) => {
      await this.repo.softDeleteMessage(messageId, tx);
      await writeAuditLog(tx, {
        userId: current.userId,
        action: "delete_message",
        entityType: "message",
        entityId: messageId,
        oldValue: { conversationId: message.conversationId },
      });
    });

    return { id: messageId, conversationId: message.conversationId };
  }

  /** Hides a message only for the requesting participant. */
  async deleteMessageForMe(messageId: string, actor?: Actor) {
    const current = requireActor(actor);
    const message = await this.repo.getMessage(messageId);
    if (!message) throw new NotFoundError("Message");
    // Admins moderate threads they are not part of; the hide still only
    // applies to their own console view.
    if (current.role !== "admin") {
      await this.assertParticipant(message.conversationId, current.userId);
    }
    await this.repo.hideMessageForUser(messageId, current.userId);
    return { id: messageId, conversationId: message.conversationId };
  }

  private async assertParticipant(conversationId: string, userId: string) {
    const conversation = await this.repo.getById(conversationId);
    const isParticipant = conversation.participants.some(
      (participant) => participant.userId === userId,
    );
    if (!isParticipant) throw new NotFoundError("Message");
  }

  async searchParticipants(id: string, q: string, actor?: Actor) {
    requireRole(actor, "admin");
    const conversation = await this.repo.getById(id);
    const existing = new Set(
      conversation.participants.map((participant) => participant.userId),
    );
    const users = await this.repo.searchUsers(q, [...existing]);
    return users.map<ParticipantCandidateRow>((user) => ({
      userId: user.id,
      fullName: fullName(user),
      email: user.email,
      profilePhotoUrl: user.profilePhotoUrl,
      role: user.role.roleName,
    }));
  }

  async listNotifications(
    query: ListMessagingNotificationsQuery,
    actor?: Actor,
  ): Promise<Paginated<MessagingNotificationRow>> {
    const current = requireActor(actor);
    const pagination = normalizePagination(query);
    const page = await this.repo.listNotifications(
      current.userId,
      query,
      pagination,
    );
    return {
      items: page.items.map(toNotification),
      meta: page.meta,
    };
  }

  async getNotificationCounts(actor?: Actor): Promise<NotificationCounts> {
    const current = requireActor(actor);
    const groups = await this.repo.notificationCounts(current.userId);
    let read = 0;
    let unread = 0;
    for (const group of groups) {
      if (group.isRead) read += group._count._all;
      else unread += group._count._all;
    }
    return { total: read + unread, read, unread };
  }

  /**
   * Badge totals for the resident navigation. Messages come from real unread
   * threads; reports and applications come from unread update notifications.
   */
  async getResidentNavCounts(actor?: Actor) {
    const current = requireActor(actor);
    const [messages, groups] = await Promise.all([
      this.repo.unreadForUser(current.userId),
      this.repo.notificationUnreadByReference(current.userId),
    ]);

    const byReference: Record<string, number> = {};
    for (const group of groups) {
      if (!group.referenceType) continue;
      byReference[group.referenceType] =
        (byReference[group.referenceType] ?? 0) + group._count._all;
    }

    return {
      messages,
      reports: byReference.report ?? 0,
      applications: byReference.adoption_request ?? 0,
    };
  }

  /**
   * Clears the "new activity" badge for a resident navigation page once the
   * user actually opens it.
   */
  async markResidentNavSeen(
    href: "/messages" | "/reports" | "/applications",
    actor?: Actor,
  ) {
    const current = requireActor(actor);

    if (href === "/messages") {
      await this.repo.markAllConversationsRead(current.userId);
    } else if (href === "/reports") {
      await this.repo.markNotificationsReadByReference(current.userId, "report");
    } else {
      await this.repo.markNotificationsReadByReference(
        current.userId,
        "adoption_request",
      );
    }

    return { href };
  }

  async markNotificationRead(id: string, isRead: boolean, actor?: Actor) {
    const current = requireActor(actor);
    const result = await this.repo.markNotificationRead(id, isRead, current.userId);
    if (result.count === 0) throw new NotFoundError("Notification");
    return { id, isRead };
  }

  async markAllNotificationsRead(actor?: Actor) {
    const current = requireActor(actor);
    const result = await this.repo.markAllNotificationsRead(current.userId);
    return { updated: result.count };
  }

  unreadForUser(userId: string) {
    return this.repo.unreadForUser(userId);
  }

  async getCounts(actor?: Actor): Promise<MessagingCounts> {
    const current = requireRole(actor, "admin");
    const [conversations, unread] = await Promise.all([
      this.repo.lastMessages(),
      this.repo.countUnreadMessages(current.userId),
    ]);
    let needsReply = 0;

    for (const conversation of conversations) {
      const lastMessage = conversation.messages[0];
      if (lastMessage && lastMessage.senderUserId !== current.userId) needsReply += 1;
    }

    return {
      open: conversations.filter((conversation) => conversation.status === "open").length,
      closed: conversations.filter((conversation) => conversation.status === "closed").length,
      needsReply,
      unread,
      total: conversations.length,
    };
  }
}

export const messagingService = new MessagingService();
