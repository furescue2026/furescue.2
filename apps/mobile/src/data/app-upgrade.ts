import * as Application from "expo-application";
import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

import { markOnboardingSeen } from "./onboarding-storage";
import { clearLocalReportStorage } from "./report-queue-storage";

const VERSION_KEY = "furescue.app.version";
const ONBOARDING_KEY = "furescue.onboarding.seen";

/** Every persisted key owned by the app (SecureStore on device, localStorage on web). */
const CACHE_KEYS = [
  "furescue.session.token",
  "furescue.session.user",
  "furescue.session.persistent",
  "furescue.push.promptDismissed",
  "furescue.tab-badges-seen",
  "furescue.tab-badges-seen-at",
  "furescue.report.queue",
];

async function read(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    return typeof localStorage === "undefined" ? null : localStorage.getItem(key);
  }
  return SecureStore.getItemAsync(key);
}

async function write(key: string, value: string): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof localStorage !== "undefined") localStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function remove(key: string): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof localStorage !== "undefined") localStorage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

/** Identifies the installed binary; a new APK changes the build number. */
function installedVersion(): string | null {
  if (Platform.OS === "web") {
    return Constants.expoConfig?.version ?? null;
  }
  const version = Application.nativeApplicationVersion?.trim();
  const build = Application.nativeBuildVersion?.trim();
  if (!version && !build) return null;
  return `${version ?? "0"}(${build ?? "0"})`;
}

async function hasExistingAppData(): Promise<boolean> {
  const checks = await Promise.all([
    read(ONBOARDING_KEY),
    ...CACHE_KEYS.map((key) => read(key)),
  ]);
  return checks.some((value) => value !== null);
}

async function clearAppCache(): Promise<void> {
  await Promise.allSettled([
    ...CACHE_KEYS.map((key) => remove(key)),
    remove(ONBOARDING_KEY),
    clearLocalReportStorage(),
  ]);
}

export type AppUpgradeResult = "none" | "upgraded";

/**
 * Clears cached data and the stored session when the installed APK differs
 * from the last one this device ran, so an updated build always starts fresh
 * on the login screen. The first run on a brand-new install is left alone.
 */
export async function checkAppUpgrade(): Promise<AppUpgradeResult> {
  try {
    const version = installedVersion();
    if (!version) return "none";

    const stored = await read(VERSION_KEY);
    if (stored === version) return "none";

    // No marker yet: an existing install updating to this build still has
    // old data to clear, while a fresh install has nothing to clean.
    if (stored === null && !(await hasExistingAppData())) {
      await write(VERSION_KEY, version);
      return "none";
    }

    await clearAppCache();
    // Skip the intro next time so signed-out launches land on login directly.
    await markOnboardingSeen();
    await write(VERSION_KEY, version);
    return "upgraded";
  } catch {
    return "none";
  }
}
