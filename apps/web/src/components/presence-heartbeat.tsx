"use client";

import { usePresenceHeartbeat } from "@/hooks/use-presence-heartbeat";

/** Mounts the shared presence heartbeat for an authenticated app shell. */
export function PresenceHeartbeat() {
  usePresenceHeartbeat();
  return null;
}
