import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const SEEN_KEY = "furescue.onboarding.seen";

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

/** True once this device has already been through the intro slides. */
export async function hasSeenOnboarding(): Promise<boolean> {
  try {
    return (await read(SEEN_KEY)) === "1";
  } catch {
    return false;
  }
}

export async function markOnboardingSeen(): Promise<void> {
  try {
    await write(SEEN_KEY, "1");
  } catch {
    // A missed flag only costs one extra intro visit; not worth failing over.
  }
}
