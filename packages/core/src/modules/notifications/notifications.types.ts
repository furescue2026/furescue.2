import type { DevicePlatform, NotificationChannel, NotificationType } from "../../generated/prisma/enums.ts";

export interface CreateNotificationInput {
  recipientUserId: string;
  notificationType: NotificationType;
  title: string;
  body: string;
  referenceType?: string;
  referenceId?: string;
  channel?: NotificationChannel;
}

export interface ListNotificationsQuery {
  page?: number;
  pageSize?: number;
  unreadOnly?: boolean;
}

export interface RegisterDeviceTokenInput {
  expoPushToken: string;
  platform: DevicePlatform;
  deviceId?: string;
}

export interface PushPayload {
  title: string;
  body: string;
  data?: Record<string, unknown>;
}
