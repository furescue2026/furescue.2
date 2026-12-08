/**
 * Small dev-only logger for chat diagnostics. Prints to the terminal that runs
 * `npx expo start` (Metro streams app console output there).
 *
 * Enable in a production build with EXPO_PUBLIC_DEBUG_CHAT=1.
 */
const enabled =
  typeof __DEV__ !== "undefined" && __DEV__ ||
  process.env.EXPO_PUBLIC_DEBUG_CHAT === "1";

export function chatLog(
  scope: string,
  message: string,
  data?: Record<string, unknown>,
): void {
  if (!enabled) return;
  if (data === undefined) {
    console.log(`[chat:${scope}] ${message}`);
  } else {
    console.log(`[chat:${scope}] ${message}`, data);
  }
}

export function chatError(scope: string, message: string, error: unknown): void {
  if (!enabled) return;
  console.warn(`[chat:${scope}] ${message}`, error);
}
