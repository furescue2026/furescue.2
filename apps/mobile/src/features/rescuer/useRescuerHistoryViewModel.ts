import { useCallback, useEffect, useState } from "react";

import { rescuerHistoryDataSource } from "@/data";
import {
  RESCUER_HISTORY_STATUSES,
  selectRescuerHistory,
  type RescuerAssignment,
  type RescuerHistoryState,
} from "@/domain/rescuer";

import type { RescuerHistoryDataSource } from "@/data/rescuer-history";
import { useLiveRefresh } from "@/hooks/use-live-refresh";

interface Options {
  data?: RescuerHistoryDataSource;
}

/** Presentation state for the accepted/failed/declined/completed history screen. */
export function useRescuerHistoryViewModel({
  data = rescuerHistoryDataSource,
}: Options = {}) {
  const [history, setHistory] = useState<RescuerHistoryState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const assignments: RescuerAssignment[] = await data.loadHistory();
    setHistory(selectRescuerHistory(assignments, undefined, RESCUER_HISTORY_STATUSES));
    setError(null);
  }, [data]);

  useEffect(() => {
    let active = true;

    load()
      .catch(() => {
        if (active) setError("Couldn't load your rescue history.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [load]);

  const reload = useCallback(async () => {
    try {
      await load();
    } catch {
      setError("Couldn't load your rescue history.");
    }
  }, [load]);

  const { refreshing, refresh } = useLiveRefresh(load, {
    onError: () => setError("Couldn't load your rescue history."),
  });

  return { history, loading, refreshing, refresh, error, reload };
}
