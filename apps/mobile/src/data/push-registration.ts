import { Platform } from "react-native";

import { requestJson } from "./http";
import { getDevicePushToken } from "./push-notifications";

let registeredToken: string | null = null;

/** Registers this install for push after sign-in. Best-effort: never throws. */
export async function registerPushToken(sessionToken: string): Promise<void> {
  if (Platform.OS === "web") return;

  const expoPushToken = await getDevicePushToken();
  if (!expoPushToken) return;

  registeredToken = expoPushToken;

  try {
    await requestJson<{ id: string }>("/api/notifications/device-tokens", {
      method: "POST",
      body: { expoPushToken, platform: Platform.OS },
      token: sessionToken,
      networkMessage: "Couldn't enable push notifications.",
      fallbackMessage: "Couldn't enable push notifications.",
    });
  } catch {
    // Push registration is best-effort; the app still works without it.
  }
}

/** Removes this install's token on sign-out. Best-effort: never throws. */
export async function unregisterPushToken(sessionToken: string): Promise<void> {
  const expoPushToken = registeredToken;
  registeredToken = null;
  if (!expoPushToken) return;

  try {
    await requestJson<{ removed: number }>("/api/notifications/device-tokens", {
      method: "DELETE",
      body: { expoPushToken },
      token: sessionToken,
      networkMessage: "Couldn't disable push notifications.",
      fallbackMessage: "Couldn't disable push notifications.",
    });
  } catch {
    // Ignore: the token will be pruned on the next failed delivery.
  }
}
