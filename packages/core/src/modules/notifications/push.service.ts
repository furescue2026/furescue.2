import { notificationsRepository } from "./notifications.repository.ts";
import type { PushPayload } from "./notifications.types.ts";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const BATCH_SIZE = 100;

interface ExpoPushMessage {
  to: string;
  title: string;
  body: string;
  sound: "default";
  channelId?: string;
  priority?: "default" | "normal" | "high";
  data?: Record<string, unknown>;
}

interface ExpoPushTicket {
  status: "ok" | "error";
  details?: { error?: string };
}

interface ExpoPushResponse {
  data?: ExpoPushTicket[];
}

async function postBatch(messages: ExpoPushMessage[]): Promise<string[]> {
  const response = await fetch(EXPO_PUSH_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify(messages),
  });

  if (!response.ok) return [];

  const payload = (await response.json().catch(() => null)) as ExpoPushResponse | null;
  const invalid: string[] = [];

  payload?.data?.forEach((ticket, index) => {
    const message = messages[index];
    if (
      message &&
      ticket.status === "error" &&
      ticket.details?.error === "DeviceNotRegistered"
    ) {
      invalid.push(message.to);
    }
  });

  return invalid;
}

/**
 * Delivers a notification to every registered device of one user through the
 * Expo Push service. Tokens the service reports as unregistered are pruned.
 */
export async function sendPushToUser(userId: string, payload: PushPayload): Promise<void> {
  const tokens = await notificationsRepository.listDeviceTokens(userId);
  if (tokens.length === 0) return;

  const messages: ExpoPushMessage[] = tokens.map((token) => ({
    to: token.expoPushToken,
    title: payload.title,
    body: payload.body,
    sound: "default",
    // Match the high-importance channel created in the mobile app so Android
    // shows heads-up banners for adoption, rescue, and message updates.
    channelId: "default",
    priority: "high",
    ...(payload.data ? { data: payload.data } : {}),
  }));

  const invalid: string[] = [];

  for (let start = 0; start < messages.length; start += BATCH_SIZE) {
    invalid.push(...(await postBatch(messages.slice(start, start + BATCH_SIZE))));
  }

  if (invalid.length > 0) {
    await notificationsRepository.deleteDeviceTokens(invalid);
  }
}
