"use client";

import { useEffect } from "react";

/** How often an active client stamps itself present. */
const HEARTBEAT_MS = 30_000;

let subscribers = 0;
let timer: number | null = null;

function ping() {
  if (typeof document !== "undefined" && document.visibilityState === "hidden") {
    return;
  }
  void fetch("/api/presence/heartbeat", {
    method: "POST",
    cache: "no-store",
  }).catch(() => {
    // Presence is best-effort; a missed beat only delays the online window.
  });
}

function start() {
  ping();
  timer = window.setInterval(ping, HEARTBEAT_MS);
  document.addEventListener("visibilitychange", onVisibilityChange);
}

function stop() {
  if (timer !== null) {
    window.clearInterval(timer);
    timer = null;
  }
  document.removeEventListener("visibilitychange", onVisibilityChange);
}

function onVisibilityChange() {
  if (document.visibilityState === "visible") ping();
}

/**
 * Keeps the signed-in person marked active while at least one chat surface is
 * mounted. A shared timer avoids duplicate heartbeats from nested chat views.
 */
export function usePresenceHeartbeat() {
  useEffect(() => {
    subscribers += 1;
    if (subscribers === 1) start();

    return () => {
      subscribers -= 1;
      if (subscribers === 0) stop();
    };
  }, []);
}
