import { useCallback, useEffect, useMemo, useState } from "react";

import { authRepository, rescuerHomeDataSource } from "@/data";
import type { AuthUser } from "@/domain/auth";
import type { AuthRepository } from "@/domain/ports";
import {
  selectRescuerHome,
  selectRescuerRangeStats,
  type RescuerHomeData,
  type RescuerRange,
} from "@/domain/rescuer";
import { selectRescuerReportSummary } from "@/domain/rescuer-reports";

import type { RescuerHomeDataSource } from "@/data/rescuer-home";
import { useLiveRefresh } from "@/hooks/use-live-refresh";

interface RescuerHomeOptions {
  auth?: AuthRepository;
  data?: RescuerHomeDataSource;
}

/**
 * Presentation state for the rescuer home screen. All grouping, windowing, and
 * counts live in the pure selectors, so the view stays dumb.
 */
export function useRescuerHomeViewModel({
  auth = authRepository,
  data = rescuerHomeDataSource,
}: RescuerHomeOptions = {}) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [snapshot, setSnapshot] = useState<RescuerHomeData | null>(null);
  const [range, setRange] = useState<RescuerRange>("today");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [cachedUser, loaded]: [AuthUser | null, RescuerHomeData] =
      await Promise.all([auth.getCachedUser(), data.loadHome()]);
    setUser(cachedUser);
    setSnapshot(loaded);
    setError(null);
  }, [auth, data]);

  useEffect(() => {
    let active = true;

    load()
      .catch((cause) => {
        if (active) {
          setSnapshot(null);
          setError(
            cause instanceof Error ? cause.message : "Couldn't load your shift.",
          );
        }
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
    } catch (cause) {
      // Keep the last good state; error text only appears on first load.
      setError(
        cause instanceof Error ? cause.message : "Couldn't load your shift.",
      );
    }
  }, [load]);

  const home = useMemo(
    () => (snapshot ? selectRescuerHome(snapshot) : null),
    [snapshot],
  );

  const reports = useMemo(
    () =>
      snapshot
        ? selectRescuerReportSummary(snapshot.assignments, snapshot.asOf)
        : null,
    [snapshot],
  );

  const rangeStats = useMemo(
    () =>
      snapshot
        ? selectRescuerRangeStats(snapshot.assignments, snapshot.asOf, range)
        : null,
    [snapshot, range],
  );

  const firstName = user?.firstName?.trim() || "rescuer";
  const signOut = () => auth.signOut();

  const { refreshing, refresh } = useLiveRefresh(load, {
    onError: (cause) =>
      setError(cause instanceof Error ? cause.message : "Couldn't load your shift."),
  });

  return {
    firstName,
    home,
    reports,
    range,
    setRange,
    rangeStats,
    loading,
    refreshing,
    refresh,
    error,
    reload,
    signOut,
  };
}
