import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

import {
  isChatBackgroundId,
  type ChatBackgroundId,
} from "@/domain/chat-backgrounds";

/** Wallpaper choice is remembered per contact so each chat keeps its look. */
function storageKey(contactUserId: string): string {
  return `furescue.chat.background.${contactUserId}`;
}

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

export async function loadChatBackground(
  contactUserId: string,
): Promise<ChatBackgroundId | null> {
  try {
    const value = await read(storageKey(contactUserId));
    return value && isChatBackgroundId(value) ? value : null;
  } catch {
    return null;
  }
}

export async function saveChatBackground(
  contactUserId: string,
  id: ChatBackgroundId,
): Promise<void> {
  try {
    await write(storageKey(contactUserId), id);
  } catch {
    // A wallpaper preference is not worth failing the screen over.
  }
}
