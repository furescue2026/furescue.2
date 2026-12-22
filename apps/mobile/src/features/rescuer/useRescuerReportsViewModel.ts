import { useCallback, useEffect, useRef, useState } from "react";

import { rescuerAnalyticsDataSource } from "@/data";
import type { RescuerAnalyticsDataSource } from "@/data/rescuer-analytics";
import type {
  RescuerAnalyticsData,
  RescuerAnalyticsRange,
} from "@/domain/rescuer-analytics";
import { useLiveRefresh } from "@/hooks/use-live-refresh";

interface Options {
  data?: RescuerAnalyticsDataSource;
}

function loadErrorMessage(cause: unknown): string {
  if (cause instanceof Error && cause.message) return cause.message;
  return "Couldn't load your reports.";
}

/** Loads the rescuer's personal analytics for the selected range. */
export function useRescuerReportsViewModel({
  data = rescuerAnalyticsDataSource,
}: Options = {}) {
  const [range, setRange] = useState<RescuerAnalyticsRange>("all");
  const [analytics, setAnalytics] = useState<RescuerAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const rangeRef = useRef(range);
  rangeRef.current = range;
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    try {
      const result = await data.loadAnalytics({ range: rangeRef.current });
      if (id !== requestId.current) return;
      setAnalytics(result);
      setError(null);
    } catch (cause) {
      if (id !== requestId.current) return;
      throw cause;
    }
  }, [data]);

  useEffect(() => {
    let active = true;

    load()
      .catch((cause) => {
        if (active) setError(loadErrorMessage(cause));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [load, range]);

  const reload = useCallback(async () => {
    try {
      await load();
    } catch (cause) {
      setError(loadErrorMessage(cause));
    }
  }, [load]);

  const { refreshing, refresh } = useLiveRefresh(load, {
    onError: (cause) => setError(loadErrorMessage(cause)),
  });

  return {
    analytics,
    range,
    setRange,
    loading,
    refreshing,
    refresh,
    error,
    reload,
  };
}
