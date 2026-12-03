import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

/** How often screens silently re-sync while the app is in the foreground. */
const DEFAULT_INTERVAL_MS = 15_000;

interface LiveRefreshOptions {
  /** Override the background re-sync cadence. */
  intervalMs?: number;
  /** Reports a failed pull-to-refresh; background syncs always stay quiet. */
  onError?: (cause: unknown) => void;
  enabled?: boolean;
}

/**
 * Keeps a screen's data live without manual refresh: polls while the app is
 * foregrounded and re-syncs whenever it returns, and exposes pull-to-refresh
 * state for the screen's `RefreshControl`.
 */
export function useLiveRefresh(
  load: () => Promise<void>,
  {
    intervalMs = DEFAULT_INTERVAL_MS,
    onError,
    enabled = true,
  }: LiveRefreshOptions = {},
) {
  const [refreshing, setRefreshing] = useState(false);
  const inFlight = useRef(false);

  const sync = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      await load();
    } catch {
      // Keep the last known data on a network hiccup.
    } finally {
      inFlight.current = false;
    }
  }, [load]);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setRefreshing(true);
    try {
      await load();
    } catch (cause) {
      onError?.(cause);
    } finally {
      setRefreshing(false);
      inFlight.current = false;
    }
  }, [load, onError]);

  useEffect(() => {
    if (!enabled) return;

    const timer = setInterval(() => {
      if (AppState.currentState === "active") void sync();
    }, intervalMs);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void sync();
    });

    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [enabled, intervalMs, sync]);

  return { refreshing, refresh, sync };
}
