import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Device from "expo-device";
import { Platform } from "react-native";

import { loadNotifications } from "./notifications-module";

function projectId(): string | undefined {
  return (
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId
  );
}

/**
 * Requests notification permission and returns this install's Expo push token.
 * Returns null on web, simulators, denied permission, or a missing project id.
 */
export async function getDevicePushToken(): Promise<string | null> {
  if (Platform.OS === "web" || !Device.isDevice) return null;

  // Remote push is unavailable in Expo Go (SDK 53+); the native channel
  // module is null there, so skip it entirely until we run a dev build.
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    return null;
  }

  const Notifications = await loadNotifications();
  if (!Notifications) return null;

  const current = await Notifications.getPermissionsAsync();
  const status =
    current.status === "granted"
      ? current.status
      : (await Notifications.requestPermissionsAsync()).status;

  if (status !== "granted") return null;

  if (Platform.OS === "android") {
    try {
      await Notifications.setNotificationChannelAsync("default", {
        name: "Default",
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    } catch {
      return null;
    }
  }

  const id = projectId();
  if (!id) return null;

  try {
    const token = await Notifications.getExpoPushTokenAsync({ projectId: id });
    return token.data;
  } catch {
    return null;
  }
}
