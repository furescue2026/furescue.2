import type { AppNotification } from "@/domain/notifications";
import type { SessionStorage } from "@/domain/ports";

import { requestJson } from "./http";

interface NotificationPayload {
  id: string;
  type: string;
  title: string;
  body: string;
  isRead: boolean;
  sentAt: string;
  referenceType: string | null;
  referenceId: string | null;
}

interface NotificationPagePayload {
  items: NotificationPayload[];
}

/** Port the profile bell and notifications screen depend on. */
export interface NotificationsDataSource {
  list(): Promise<AppNotification[]>;
  unreadCount(): Promise<number>;
  markRead(id: string): Promise<void>;
  markAllRead(): Promise<void>;
}

function toNotification(item: NotificationPayload): AppNotification {
  return {
    id: item.id,
    type: item.type,
    title: item.title,
    body: item.body,
    isRead: item.isRead,
    sentAt: item.sentAt,
    referenceType: item.referenceType,
    referenceId: item.referenceId,
  };
}

/** HTTP implementation backed by `/api/notifications`. */
export class HttpNotificationsGateway implements NotificationsDataSource {
  constructor(private readonly session: SessionStorage) {}

  private async token() {
    return (await this.session.read())?.token;
  }

  async list(): Promise<AppNotification[]> {
    const payload = await requestJson<NotificationPagePayload>(
      "/api/notifications?page=1&pageSize=50",
      {
        token: await this.token(),
        networkMessage: "Can't load notifications. Check your connection.",
        fallbackMessage: "We couldn't load your notifications.",
      },
    );
    return payload.items.map(toNotification);
  }

  async unreadCount(): Promise<number> {
    const payload = await requestJson<{ unread: number }>(
      "/api/notifications/unread-count",
      {
        token: await this.token(),
        networkMessage: "Can't check notifications. Check your connection.",
        fallbackMessage: "We couldn't check your notifications.",
      },
    );
    return payload.unread;
  }

  async markRead(id: string): Promise<void> {
    await requestJson<{ id: string }>(`/api/notifications/${id}/read`, {
      method: "POST",
      body: { isRead: true },
      token: await this.token(),
      networkMessage: "Can't update this notification. Check your connection.",
      fallbackMessage: "We couldn't update this notification.",
    });
  }

  async markAllRead(): Promise<void> {
    await requestJson<{ updated: number }>("/api/notifications/mark-all-read", {
      method: "POST",
      token: await this.token(),
      networkMessage: "Can't update notifications. Check your connection.",
      fallbackMessage: "We couldn't update your notifications.",
    });
  }
}
