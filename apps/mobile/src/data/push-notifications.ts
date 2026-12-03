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

/** Where remote push can actually be used on this build/device. */
function pushSupported(): boolean {
  return (
    Platform.OS !== "web" &&
    Device.isDevice &&
    // Remote push is unavailable in Expo Go (SDK 53+); its native channel
    // module is null, so skip it entirely until we run a dev build.
    Constants.executionEnvironment !== ExecutionEnvironment.StoreClient
  );
}

export type PushPermissionState =
  | "granted"
  | "denied"
  | "undetermined"
  | "unavailable";

/** Reads the current OS permission without ever showing the system dialog. */
export async function getPushPermissionState(): Promise<PushPermissionState> {
  if (!pushSupported()) return "unavailable";

  const Notifications = await loadNotifications();
  if (!Notifications) return "unavailable";

  try {
    const permission = await Notifications.getPermissionsAsync();
    if (permission.granted) return "granted";
    return permission.canAskAgain ? "undetermined" : "denied";
  } catch {
    return "unavailable";
  }
}

/**
 * Shows the OS permission dialog. Call this only after the in-app,
 * brand-designed explainer has been accepted.
 */
export async function requestPushPermission(): Promise<boolean> {
  if (!pushSupported()) return false;

  const Notifications = await loadNotifications();
  if (!Notifications) return false;

  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    const next = await Notifications.requestPermissionsAsync();
    return next.granted;
  } catch {
    return false;
  }
}

/**
 * Returns this install's Expo push token when permission has already been
 * granted. Never prompts: the custom in-app sheet owns that decision.
 */
export async function getDevicePushToken(): Promise<string | null> {
  if (!pushSupported()) return null;

  const Notifications = await loadNotifications();
  if (!Notifications) return null;

  const current = await Notifications.getPermissionsAsync();
  if (!current.granted) return null;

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
