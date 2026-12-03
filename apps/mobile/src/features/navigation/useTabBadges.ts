import * as SecureStore from "expo-secure-store";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

import {
  adoptionApplicationDataSource,
  chatPreviewDataSource,
  communityDataSource,
  notificationsDataSource,
  reportHistoryDataSource,
  rescuerHomeDataSource,
} from "@/data";
import type {
  AdoptionApplicationDataSource,
  ChatPreviewDataSource,
  CommunityDataSource,
  NotificationsDataSource,
  ReportHistoryDataSource,
} from "@/data";
import type { RescuerHomeData } from "@/domain/rescuer";

import type { RescuerHomeDataSource } from "@/data/rescuer-home";

/** How often the shell refreshes its badge counters. */
const POLL_MS = 5_000;
const SEEN_KEY = "furescue.tab-badges-seen";
const SEEN_AT_KEY = "furescue.tab-badges-seen-at";

/** Resident tabs whose badge counts items newer than the last visit. */
const RESIDENT_TIMESTAMP_TABS = ["index", "report", "animals-tab", "profile"] as const;

/** Application states the team owns; the resident's own submission is skipped. */
const REVIEWED_APPLICATION_STATES = new Set([
  "under_review",
  "interview_scheduled",
  "approved",
  "rejected",
  "completed",
]);

type TabCounts = Record<string, number>;
type SeenAt = Record<string, number>;

interface ResidentSources {
  applications?: AdoptionApplicationDataSource;
  community?: CommunityDataSource;
  previews?: ChatPreviewDataSource;
  reports?: ReportHistoryDataSource;
}

interface Options extends ResidentSources {
  home?: RescuerHomeDataSource;
  notifications?: NotificationsDataSource;
}

function countsFrom(home: RescuerHomeData): TabCounts {
  return {
    queue: home.queueCount,
    messages: home.unreadMessages,
  };
}

function countSince<T>(
  items: readonly T[],
  getDate: (item: T) => string | null | undefined,
  since: number,
): number {
  return items.filter((item) => {
    const value = getDate(item);
    if (!value) return false;
    const time = Date.parse(value);
    return !Number.isNaN(time) && time > since;
  }).length;
}

/** The most recent of an item's created/updated timestamps. */
function latestTouch(created: string, updated?: string | null): string {
  const createdTime = Date.parse(created);
  const updatedTime = updated ? Date.parse(updated) : Number.NaN;
  const newest = Math.max(
    Number.isNaN(createdTime) ? 0 : createdTime,
    Number.isNaN(updatedTime) ? 0 : updatedTime,
  );
  return newest > 0 ? new Date(newest).toISOString() : created;
}

async function readMap(key: string): Promise<Record<string, number>> {
  try {
    const raw = await SecureStore.getItemAsync(key);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, number>)
      : {};
  } catch {
    return {};
  }
}

async function writeMap(key: string, value: Record<string, number>) {
  try {
    await SecureStore.setItemAsync(key, JSON.stringify(value));
  } catch {
    // Persistence is optional; in-memory state still applies.
  }
}

function isTimestampTab(name: string): boolean {
  return (RESIDENT_TIMESTAMP_TABS as readonly string[]).includes(name);
}

/**
 * Per-tab "new since last visit" counters.
 *
 * Rescuers use their shift dashboard counters. Residents get live badges for
 * new feed posts, new report updates, new adoptable animals, and unread chat
 * messages. Counts poll in the background and are acknowledged only when the
 * matching tab is focused, so a badge cannot disappear early.
 */
export function useTabBadges(
  role: string | null,
  {
    home = rescuerHomeDataSource,
    applications = adoptionApplicationDataSource,
    community = communityDataSource,
    previews = chatPreviewDataSource,
    reports = reportHistoryDataSource,
    notifications = notificationsDataSource,
  }: Options = {},
) {
  const [counts, setCounts] = useState<TabCounts>({});
  const [notificationUnread, setNotificationUnread] = useState(0);
  const [seen, setSeen] = useState<TabCounts>({});
  const seenAt = useRef<SeenAt>({});

  useEffect(() => {
    let active = true;
    void Promise.all([readMap(SEEN_KEY), readMap(SEEN_AT_KEY)]).then(
      ([storedSeen, storedSeenAt]) => {
        if (!active) return;
        setSeen(storedSeen);
        seenAt.current = storedSeenAt;
      },
    );
    return () => {
      active = false;
    };
  }, []);

  const residentCounts = useCallback(async (): Promise<TabCounts> => {
    const [posts, history, animals, myApplications, chatPreviews] = await Promise.all([
      community.loadFeed(),
      reports.listMyReports(),
      applications.loadAvailableAnimals(),
      applications.loadMyApplications(),
      previews.loadPreviews(),
    ]);

    const now = Date.now();
    let initialized = false;
    for (const tab of RESIDENT_TIMESTAMP_TABS) {
      if (!seenAt.current[tab]) {
        seenAt.current[tab] = now;
        initialized = true;
      }
    }
    if (initialized) void writeMap(SEEN_AT_KEY, seenAt.current);

    const since = (tab: string) => seenAt.current[tab] ?? now;

    return {
      index: countSince(
        posts.filter((post) => post.listingStatus === "published"),
        (post) => post.createdAt,
        since("index"),
      ),
      report: countSince(
        history,
        (report) => report.latestUpdate?.changedAt,
        since("report"),
      ),
      "animals-tab": countSince(
        animals,
        (animal) => latestTouch(animal.createdAt, animal.updatedAt),
        since("animals-tab"),
      ),
      profile: countSince(
        myApplications.filter((application) =>
          REVIEWED_APPLICATION_STATES.has(application.status),
        ),
        (application) => application.updatedAt ?? application.reviewedAt,
        since("profile"),
      ),
      messages: chatPreviews.reduce(
        (total, preview) => total + preview.unreadCount,
        0,
      ),
    };
  }, [applications, community, previews, reports]);

  const refresh = useCallback(async () => {
    if (role === "rescuer") {
      try {
        const [homeData, unread] = await Promise.all([
          home.loadHome(),
          notifications.unreadCount().catch(() => null),
        ]);
        setCounts(countsFrom(homeData));
        if (unread !== null) setNotificationUnread(unread);
      } catch {
        // Badges are an enhancement; keep the last known values.
      }
      return;
    }

    if (role === "community_user") {
      try {
        const [resident, unread] = await Promise.all([
          residentCounts(),
          notifications.unreadCount().catch(() => null),
        ]);
        setCounts(resident);
        if (unread !== null) setNotificationUnread(unread);
      } catch {
        // Keep the last known values on a network hiccup.
      }
      return;
    }

    setCounts({});
    setNotificationUnread(0);
  }, [home, notifications, residentCounts, role]);

  useEffect(() => {
    if (role !== "rescuer" && role !== "community_user") {
      setCounts({});
      return;
    }

    let timer: ReturnType<typeof setInterval> | null = null;

    const start = () => {
      if (timer) return;
      void refresh();
      timer = setInterval(() => void refresh(), POLL_MS);
    };

    const stop = () => {
      if (!timer) return;
      clearInterval(timer);
      timer = null;
    };

    start();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") start();
      else stop();
    });

    return () => {
      stop();
      subscription.remove();
    };
  }, [refresh, role]);

  const markSeen = useCallback(
    (name: string) => {
      if (role === "community_user" && isTimestampTab(name)) {
        seenAt.current = { ...seenAt.current, [name]: Date.now() };
        void writeMap(SEEN_AT_KEY, seenAt.current);
        setCounts((current) => {
          if (!current[name]) return current;
          return { ...current, [name]: 0 };
        });
        return;
      }

      setSeen((current) => {
        const next = { ...current, [name]: counts[name] ?? 0 };
        void writeMap(SEEN_KEY, next);
        return next;
      });
    },
    [counts, role],
  );

  const unseen = (name: string) => {
    const base =
      role === "community_user" && isTimestampTab(name)
        ? (counts[name] ?? 0)
        : Math.max(0, (counts[name] ?? 0) - (seen[name] ?? 0));

    // Unread notifications live on the Profile tab, next to the bell.
    return name === "profile" ? base + notificationUnread : base;
  };

  return { unseen, markSeen, refresh };
}
