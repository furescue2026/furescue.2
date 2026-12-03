import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";

import { notificationsDataSource } from "@/data";
import type { NotificationsDataSource } from "@/data/notifications";
import { useLiveRefresh } from "@/hooks/use-live-refresh";

interface Options {
  data?: NotificationsDataSource;
}

/** Live unread count for the profile bell; refreshes while the app is open. */
export function useNotificationBadge({
  data = notificationsDataSource,
}: Options = {}) {
  const [count, setCount] = useState(0);

  const load = useCallback(async () => {
    setCount(await data.unreadCount());
  }, [data]);

  useEffect(() => {
    void load().catch(() => {
      // Keep the last known count on a network hiccup.
    });
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      void load().catch(() => {
        // Keep the last known count on a network hiccup.
      });
    }, [load]),
  );

  useLiveRefresh(load, { intervalMs: 5_000 });

  return count;
}
