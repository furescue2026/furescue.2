import Constants, { ExecutionEnvironment } from "expo-constants";
import { requireOptionalNativeModule } from "expo-modules-core";
import { Platform } from "react-native";

type NotificationsModule = typeof import("expo-notifications");

let modulePromise: Promise<NotificationsModule | null> | null = null;
let foregroundHandlerBound = false;

/**
 * Makes remote pushes visible while the app is open. Without a handler the OS
 * silently drops notifications that arrive in the foreground.
 */
function bindForegroundHandler(module: NotificationsModule): void {
  if (foregroundHandlerBound) return;
  foregroundHandlerBound = true;

  module.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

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

  if (!requireOptionalNativeModule("ExpoApplication")) {
    // The running binary was built before expo-application was linked.
    // Importing expo-notifications here would throw and crash the app.
    return Promise.resolve(null);
  }

  if (!modulePromise) {
    modulePromise = import("expo-notifications")
      .then((module) => {
        // Metro can resolve a partially initialized namespace when a native
        // dependency (ExpoApplication) is missing, so verify the API exists.
        if (typeof module.setNotificationHandler !== "function") return null;
        bindForegroundHandler(module);
        return module;
      })
      .catch(() => null);
  }

  return modulePromise;
}
