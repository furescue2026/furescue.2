import { useRouter, type Href } from "expo-router";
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
import { BellIcon } from "@/components/icons";
import { Skeleton } from "@/components/skeleton";
import { Brand, FontFamily } from "@/constants/theme";
import {
  notificationTargetPath,
  type AppNotification,
} from "@/domain/notifications";

import { useNotificationsViewModel } from "./useNotificationsViewModel";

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
    const path = notificationTargetPath(notification);
    if (path) router.push(path as Href);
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

          {items.map((notification) => (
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
                <View
                  style={[
                    styles.dot,
                    notification.isRead && styles.dotRead,
                  ]}
                />
                <Text
                  style={[
                    styles.cardTitle,
                    !notification.isRead && styles.cardTitleUnread,
                  ]}
                  numberOfLines={1}
                >
                  {notification.title}
                </Text>
                <Text style={styles.cardTime}>
                  {formatSentAt(notification.sentAt)}
                </Text>
              </View>
              <Text style={styles.cardBody} numberOfLines={3}>
                {notification.body}
              </Text>
            </Pressable>
          ))}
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
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Brand.clay,
  },
  dotRead: { backgroundColor: "transparent" },
  cardTitle: {
    flex: 1,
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
    marginTop: 5,
    marginLeft: 15,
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
