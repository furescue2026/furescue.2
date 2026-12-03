import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const PROMPT_KEY = "furescue.push.promptDismissed";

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

/** True once the resident has answered the custom notification explainer. */
export async function hasAnsweredPushPrompt(): Promise<boolean> {
  return (await read(PROMPT_KEY)) === "1";
}

export async function markPushPromptAnswered(): Promise<void> {
  await write(PROMPT_KEY, "1");
}
