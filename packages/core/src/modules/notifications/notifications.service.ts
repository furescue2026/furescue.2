import type { Prisma } from "../../generated/prisma/client.ts";
import { prisma } from "../../db/prisma.ts";
import { buildPageMeta, normalizePagination } from "../../shared/pagination.ts";
import type { Paginated } from "../../shared/types.ts";
import { NotificationsRepository, notificationsRepository } from "./notifications.repository.ts";
import type {
  CreateNotificationInput,
  ListNotificationsQuery,
  PushPayload,
  RegisterDeviceTokenInput,
} from "./notifications.types.ts";
import { sendPushToUser } from "./push.service.ts";

export class NotificationsService {
  constructor(private readonly repo: NotificationsRepository = notificationsRepository) {}

  async notify(input: CreateNotificationInput, tx?: Prisma.TransactionClient) {
    const notification = await this.repo.create(input, tx);
    this.dispatchPush(input.recipientUserId, input);
    return notification;
  }

  /** Best-effort push; a delivery failure must never fail the write. */
  private dispatchPush(userId: string, input: CreateNotificationInput) {
    const payload: PushPayload = {
      title: input.title,
      body: input.body,
      data: {
        notificationType: input.notificationType,
        referenceType: input.referenceType,
        referenceId: input.referenceId,
      },
    };

    void sendPushToUser(userId, payload).catch(() => {});
  }

  /** Fan-out to every admin. Used for new reports and pending moderation. */
  async notifyAdmins(
    input: Omit<CreateNotificationInput, "recipientUserId">,
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? prisma;
    const admins = await client.user.findMany({
      where: {
        deletedAt: null,
        accountStatus: "active",
        role: { roleName: "admin" },
      },
      select: { id: true },
    });

    const result = await this.repo.createMany(
      admins.map((admin) => ({ ...input, recipientUserId: admin.id })),
      tx,
    );

    for (const admin of admins) {
      this.dispatchPush(admin.id, { ...input, recipientUserId: admin.id });
    }

    return result;
  }

  async list(
    recipientUserId: string,
    query: ListNotificationsQuery = {},
  ): Promise<Paginated<Awaited<ReturnType<NotificationsRepository["list"]>>[0][number]>> {
    const pagination = normalizePagination(query);
    const [items, total] = await this.repo.list(recipientUserId, query, pagination.skip, pagination.take);
    return { items, meta: buildPageMeta(total, pagination) };
  }

  markRead(id: string, recipientUserId: string) {
    return this.repo.markRead(id, recipientUserId);
  }

  markAllRead(recipientUserId: string) {
    return this.repo.markAllRead(recipientUserId);
  }

  unreadCount(recipientUserId: string) {
    return this.repo.unreadCount(recipientUserId);
  }

  registerDeviceToken(userId: string, input: RegisterDeviceTokenInput) {
    return this.repo.upsertDeviceToken(userId, input);
  }

  unregisterDeviceToken(userId: string, expoPushToken: string) {
    return this.repo.deleteDeviceToken(userId, expoPushToken);
  }
}

export const notificationsService = new NotificationsService();
