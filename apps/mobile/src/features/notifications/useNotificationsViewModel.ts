import { useCallback, useEffect, useState } from "react";

import { notificationsDataSource } from "@/data";
import type { NotificationsDataSource } from "@/data/notifications";
import { loadNotifications } from "@/data/notifications-module";
import type { AppNotification } from "@/domain/notifications";
import { useLiveRefresh } from "@/hooks/use-live-refresh";

interface Options {
  data?: NotificationsDataSource;
}

/** Notification list state: live reload, optimistic read state, unread count. */
export function useNotificationsViewModel({
  data = notificationsDataSource,
}: Options = {}) {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const next = await data.list();
    setItems(next);
    setError(null);
  }, [data]);

  useEffect(() => {
    let active = true;

    load()
      .catch(() => {
        if (active) setError("Couldn't load your notifications.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [load]);

  // A push that lands while the feed is open should appear immediately.
  useEffect(() => {
    let active = true;
    let subscription: { remove: () => void } | undefined;

    void (async () => {
      const Notifications = await loadNotifications();
      if (!Notifications || !active) return;

      subscription = Notifications.addNotificationReceivedListener(() => {
        void load().catch(() => {});
      });
    })();

    return () => {
      active = false;
      subscription?.remove();
    };
  }, [load]);

  const markRead = useCallback(
    async (id: string) => {
      const target = items.find((item) => item.id === id);
      if (!target || target.isRead) return;

      setItems((current) =>
        current.map((item) => (item.id === id ? { ...item, isRead: true } : item)),
      );
      try {
        await data.markRead(id);
      } catch {
        setItems((current) =>
          current.map((item) =>
            item.id === id ? { ...item, isRead: false } : item,
          ),
        );
      }
    },
    [data, items],
  );

  const markAllRead = useCallback(async () => {
    const previous = items;
    setItems((current) => current.map((item) => ({ ...item, isRead: true })));
    try {
      await data.markAllRead();
    } catch {
      setItems(previous);
      setError("Couldn't mark your notifications as read.");
    }
  }, [data, items]);

  const { refreshing, refresh } = useLiveRefresh(load, {
    intervalMs: 20_000,
    onError: () => setError("Couldn't load your notifications."),
  });

  return {
    items,
    unread: items.filter((item) => !item.isRead).length,
    loading,
    refreshing,
    error,
    refresh,
    markRead,
    markAllRead,
  };
}
