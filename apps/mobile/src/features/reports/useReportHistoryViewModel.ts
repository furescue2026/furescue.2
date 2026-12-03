import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

import { reportHistoryDataSource } from "@/data";
import type { ReportHistoryDataSource } from "@/data";
import type { MyReport } from "@/domain/report-submission";

const LOAD_ERROR = "We couldn't load your reports.";
/** How often the list silently re-syncs while the app is in the foreground. */
const SYNC_INTERVAL_MS = 15_000;

/**
 * Owns the resident's report history: loading, errors, and refresh. The Report
 * screen only renders this state through `ReportHistorySection`.
 */
export function useReportHistoryViewModel(
  data: ReportHistoryDataSource = reportHistoryDataSource,
) {
  const [reports, setReports] = useState<MyReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  const load = useCallback(
    async (quiet = false) => {
      try {
        const list = await data.listMyReports();
        setReports(list);
        setError(null);
      } catch (cause) {
        // Background re-sync keeps the last known list on a network hiccup.
        if (!quiet) {
          setError(cause instanceof Error ? cause.message : LOAD_ERROR);
        }
      } finally {
        setLoading(false);
      }
    },
    [data],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const reload = useCallback(() => load(), [load]);

  /** Pull-to-refresh: shows the platform spinner and reports failures. */
  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
      inFlight.current = false;
    }
  }, [load]);

  /** Background re-sync: stays quiet so the list never flashes a spinner. */
  const sync = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      await load(true);
    } finally {
      inFlight.current = false;
    }
  }, [load]);

  // Live list: poll while foregrounded and re-sync when the app returns.
  useEffect(() => {
    const timer = setInterval(() => {
      if (AppState.currentState === "active") void sync();
    }, SYNC_INTERVAL_MS);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void sync();
    });

    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [sync]);

  return { reports, loading, refreshing, error, reload, refresh, sync };
}
