import { useEffect } from "react";
import { AppState } from "react-native";

import { messagingDataSource } from "@/data";
import type { MessagingDataSource } from "@/data/messaging-gateway";
import { chatLog } from "@/lib/debug-chat";

const HEARTBEAT_MS = 30_000;

/**
 * Keeps the signed-in person marked active while a chat surface is mounted.
 * Beats pause while the app is in the background and resume on return.
 */
export function usePresenceHeartbeat(
  messages: MessagingDataSource = messagingDataSource,
) {
  useEffect(() => {
    let active = true;

    const ping = () => {
      if (!active) return;
      if (AppState.currentState !== "active") {
        chatLog("presence", "paused (app not active)", {
          state: AppState.currentState,
        });
        return;
      }
      void messages.touchPresence?.().catch(() => {
        // Presence is best-effort; the next beat retries.
      });
    };

    ping();
    const timer = setInterval(ping, HEARTBEAT_MS);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") ping();
    });

    return () => {
      active = false;
      clearInterval(timer);
      subscription.remove();
    };
  }, [messages]);
}
