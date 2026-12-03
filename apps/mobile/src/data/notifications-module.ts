import Constants, { ExecutionEnvironment } from "expo-constants";
import { Platform } from "react-native";

type NotificationsModule = typeof import("expo-notifications");

let modulePromise: Promise<NotificationsModule | null> | null = null;

/**
 * Loads expo-notifications lazily. Native module resolution happens at import
 * time, so a missing ExpoApplication (web, Expo Go, or a stale dev build) would
 * otherwise crash the whole app at boot.
 */
export function loadNotifications(): Promise<NotificationsModule | null> {
  if (Platform.OS === "web") return Promise.resolve(null);

  // Expo Go can't do remote push on Android (SDK 53+), and importing the module
  // there only prints "not fully supported" warnings. Skip it entirely.
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    return Promise.resolve(null);
  }

  if (!modulePromise) {
    modulePromise = import("expo-notifications").catch(() => null);
  }

  return modulePromise;
}
