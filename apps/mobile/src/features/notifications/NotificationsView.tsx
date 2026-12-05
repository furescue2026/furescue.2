import { useRouter, type Href } from "expo-router";
import type { ComponentType } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { BackButton } from "@/components/back-button";
import { authRepository } from "@/data";
import {
  BellIcon,
  CalendarIcon,
  ChatIcon,
  DocumentIcon,
  MapPinIcon,
  PawIcon,
  ShieldIcon,
} from "@/components/icons";
import { Skeleton } from "@/components/skeleton";
import { Brand, FontFamily } from "@/constants/theme";
import {
  notificationTargetPath,
  type AppNotification,
} from "@/domain/notifications";

import { useNotificationsViewModel } from "./useNotificationsViewModel";

type IconComponent = ComponentType<{ size?: number; color?: string }>;

interface NotificationMeta {
  label: string;
  icon: IconComponent;
  color: string;
  tint: string;
}

/** Groups the feed by the event that produced it, not just the raw enum. */
const NOTIFICATION_META: Record<string, NotificationMeta> = {
  report_status: {
    label: "Report",
    icon: MapPinIcon,
    color: Brand.moss,
    tint: "rgba(22,96,59,0.10)",
  },
  rescue_assignment: {
    label: "Rescue",
    icon: ShieldIcon,
    color: Brand.forest,
    tint: "rgba(15,58,36,0.10)",
  },
  adoption_status: {
    label: "Adoption",
    icon: PawIcon,
    color: "#8a5a12",
    tint: "rgba(138,90,18,0.10)",
  },
  new_message: {
    label: "Message",
    icon: ChatIcon,
    color: Brand.clay,
    tint: "rgba(31,122,77,0.10)",
  },
  vaccination_due: {
    label: "Health",
    icon: CalendarIcon,
    color: "#8a5a12",
    tint: "rgba(138,90,18,0.10)",
  },
  announcement: {
    label: "Announcement",
    icon: BellIcon,
    color: Brand.moss,
    tint: "rgba(22,96,59,0.10)",
  },
  system: {
    label: "Update",
    icon: DocumentIcon,
    color: Brand.ink55,
    tint: "rgba(16,36,26,0.07)",
  },
};

const FALLBACK_META: NotificationMeta = {
  label: "Update",
  icon: BellIcon,
  color: Brand.ink55,
  tint: "rgba(16,36,26,0.07)",
};

function metaFor(type: string): NotificationMeta {
  return NOTIFICATION_META[type] ?? FALLBACK_META;
}

/** Both shells' notification feed, reached from the profile bell. */
export function NotificationsView() {
  const router = useRouter();
  const {
    items,
    unread,
    loading,
    refreshing,
    error,
    refresh,
    markRead,
    markAllRead,
  } = useNotificationsViewModel();

  const openNotification = (notification: AppNotification) => {
    void markRead(notification.id);
    void (async () => {
      const viewer = await authRepository.getCachedUser();
      const path = notificationTargetPath(notification, viewer?.role);
      if (path) router.push(path as Href);
    })();
  };

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.flex} edges={["top"]}>
        <View style={styles.header}>
          <BackButton onPress={() => router.back()} />
          <View style={styles.headerTitles}>
            <Text style={styles.title}>Notifications</Text>
            <Text style={styles.subtitle}>
              {unread > 0 ? `${unread} unread` : "You're all caught up"}
            </Text>
          </View>
          {unread > 0 ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => void markAllRead()}
              style={({ pressed }) => [
                styles.markAll,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.markAllText}>Mark all read</Text>
            </Pressable>
          ) : (
            <View style={styles.headerSpacer} />
          )}
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              tintColor={Brand.clay}
              colors={[Brand.clay]}
            />
          }
        >
          {error ? <Text style={styles.error}>{error}</Text> : null}

          {loading && items.length === 0
            ? [0, 1, 2].map((index) => (
                <View key={index} style={styles.card}>
                  <Skeleton width="70%" height={14} borderRadius={6} />
                  <Skeleton
                    width="92%"
                    height={10}
                    borderRadius={5}
                    style={styles.skeletonBody}
                  />
                </View>
              ))
            : null}

          {!loading && items.length === 0 ? (
            <View style={styles.empty}>
              <View style={styles.emptyIcon}>
                <BellIcon size={22} color={Brand.moss} />
              </View>
              <Text style={styles.emptyTitle}>No notifications yet</Text>
              <Text style={styles.emptyBody}>
                Updates about your reports, applications, and messages will show
                up here.
              </Text>
            </View>
          ) : null}

          {items.map((notification) => {
            const meta = metaFor(notification.type);
            const TypeIcon = meta.icon;

            return (
              <Pressable
                key={notification.id}
                accessibilityRole="button"
                onPress={() => openNotification(notification)}
                style={({ pressed }) => [
                  styles.card,
                  !notification.isRead && styles.cardUnread,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.cardHead}>
                  <View style={[styles.typeIcon, { backgroundColor: meta.tint }]}>
                    <TypeIcon size={14} color={meta.color} />
                  </View>
                  <Text style={[styles.typeLabel, { color: meta.color }]}>
                    {meta.label}
                  </Text>
                  <View style={styles.headSpacer} />
                  {!notification.isRead ? <View style={styles.dot} /> : null}
                  <Text style={styles.cardTime}>
                    {formatSentAt(notification.sentAt)}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.cardTitle,
                    !notification.isRead && styles.cardTitleUnread,
                  ]}
                  numberOfLines={2}
                >
                  {notification.title}
                </Text>
                <Text style={styles.cardBody} numberOfLines={3}>
                  {notification.body}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

function formatSentAt(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const diffMs = Date.now() - date.getTime();
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;

  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Brand.paper2 },
  flex: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  headerTitles: { flex: 1 },
  title: {
    fontFamily: FontFamily.display,
    fontSize: 26,
    lineHeight: 28,
    letterSpacing: -0.6,
    color: Brand.ink,
  },
  subtitle: {
    marginTop: 2,
    fontFamily: FontFamily.medium,
    fontSize: 9.5,
    letterSpacing: 1.1,
    textTransform: "uppercase",
    color: Brand.ink55,
  },
  markAll: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(31,122,77,0.22)",
    backgroundColor: Brand.paper,
  },
  markAllText: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    letterSpacing: 0.4,
    color: Brand.moss,
  },
  headerSpacer: { width: 38 },
  content: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    paddingHorizontal: 18,
    paddingTop: 6,
    paddingBottom: 60,
    gap: 10,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    padding: 14,
  },
  cardUnread: {
    borderColor: "rgba(31,122,77,0.32)",
    backgroundColor: "#f7fcf8",
  },
  cardHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  typeIcon: {
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  typeLabel: {
    fontFamily: FontFamily.semibold,
    fontSize: 9,
    letterSpacing: 0.9,
    textTransform: "uppercase",
  },
  headSpacer: { flex: 1 },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Brand.clay,
  },
  cardTitle: {
    marginTop: 8,
    fontFamily: FontFamily.medium,
    fontSize: 13.5,
    lineHeight: 18,
    color: Brand.ink70,
  },
  cardTitleUnread: {
    fontFamily: FontFamily.semibold,
    color: Brand.ink,
  },
  cardTime: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    color: Brand.ink55,
  },
  cardBody: {
    marginTop: 4,
    fontFamily: FontFamily.sans,
    fontSize: 12.5,
    lineHeight: 18,
    color: Brand.ink70,
  },
  skeletonBody: { marginTop: 10 },
  error: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: "#B4462F",
    paddingVertical: 4,
  },
  empty: {
    alignItems: "center",
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  emptyIcon: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Brand.sand,
  },
  emptyTitle: {
    marginTop: 14,
    fontFamily: FontFamily.medium,
    fontSize: 15,
    color: Brand.ink,
  },
  emptyBody: {
    marginTop: 6,
    textAlign: "center",
    fontFamily: FontFamily.sans,
    fontSize: 12.5,
    lineHeight: 18,
    color: Brand.ink55,
  },
  pressed: { opacity: 0.7 },
});
