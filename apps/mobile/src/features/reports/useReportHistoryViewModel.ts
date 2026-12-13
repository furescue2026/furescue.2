import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";

import { reportHistoryDataSource, reportSync } from "@/data";
import type { ReportHistoryDataSource } from "@/data";
import { REPORT_STATUS_META } from "@/domain/report-map";
import type { QueuedReport } from "@/domain/report-offline";
import type { ReportStatus } from "@/domain/rescuer";
import type { MyReport } from "@/domain/report-submission";

import { REPORT_TYPE_LABEL, SPECIES_LABEL } from "./presentation";
import { useNetworkStatus } from "./useNetworkStatus";

const LOAD_ERROR = "We couldn't load your reports.";
/** How often the list silently re-syncs while the app is in the foreground. */
const SYNC_INTERVAL_MS = 15_000;

/** `all` shows every report; any other value narrows to one lifecycle status. */
export type ReportStatusFilter = ReportStatus | "all";

/**
 * Owns the resident's report history: loading, errors, refresh, and the
 * search/status filtering applied over the list.
 */
export function useReportHistoryViewModel(
  data: ReportHistoryDataSource = reportHistoryDataSource,
) {
  const [reports, setReports] = useState<MyReport[]>([]);
  const [queuedReports, setQueuedReports] = useState<QueuedReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<ReportStatusFilter>("all");
  const inFlight = useRef(false);
  const { online } = useNetworkStatus();

  const load = useCallback(
    async (quiet = false) => {
      try {
        const list = await data.listMyReports();
        setReports(list);
        setError(null);
      } catch (cause) {
        // Offline with saved reports is expected; don't shout about it.
        if (!quiet && online) {
          setError(cause instanceof Error ? cause.message : LOAD_ERROR);
        }
      } finally {
        setLoading(false);
      }
    },
    [data, online],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const loadQueue = useCallback(async () => {
    setQueuedReports(await reportSync.list().catch(() => []));
  }, []);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  // Belt and braces: even if the OS connectivity event is missed, opening the
  // history screen with a connection drains the queue immediately.
  useEffect(() => {
    if (online) void reportSync.syncNow();
  }, [online]);

  // Saved reports appear instantly and leave as soon as they sync.
  useEffect(() => {
    return reportSync.subscribe((event) => {
      if (event.type === "synced") {
        void loadQueue();
        void load(true);
        return;
      }
      if (event.type === "queue-changed" || event.type === "queued") {
        void loadQueue();
      }
    });
  }, [load, loadQueue]);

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

  const normalizedQuery = query.trim().toLowerCase();

  const filteredReports = useMemo(() => {
    return reports.filter((report) => {
      if (statusFilter !== "all" && report.status !== statusFilter) {
        return false;
      }
      if (!normalizedQuery) return true;

      return [
        report.reportCode,
        report.description,
        report.barangay ?? "",
        report.locationLandmark ?? "",
        SPECIES_LABEL[report.species],
        REPORT_TYPE_LABEL[report.reportType],
        REPORT_STATUS_META[report.status].label,
        report.assignment?.rescuer?.name ?? "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(normalizedQuery);
    });
  }, [reports, statusFilter, normalizedQuery]);

  const isFiltered = statusFilter !== "all" || normalizedQuery.length > 0;

  /** How many reports sit in each status, for the filter chip badges. */
  const statusCounts = useMemo(() => {
    const counts = Object.fromEntries(
      (Object.keys(REPORT_STATUS_META) as ReportStatus[]).map((status) => [
        status,
        0,
      ]),
    ) as Record<ReportStatus, number>;

    for (const report of reports) {
      counts[report.status] = (counts[report.status] ?? 0) + 1;
    }

    return { all: reports.length, ...counts } as Record<
      ReportStatusFilter,
      number
    >;
  }, [reports]);

  return {
    reports,
    queuedReports,
    filteredReports,
    isFiltered,
    query,
    setQuery,
    statusFilter,
    setStatusFilter,
    statusCounts,
    loading,
    refreshing,
    error,
    reload,
    refresh,
    sync,
  };
}
