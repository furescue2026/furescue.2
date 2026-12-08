import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { CloseIcon, PawIcon, SearchIcon } from "@/components/icons";
import { Skeleton } from "@/components/skeleton";
import { UserAvatar } from "@/components/user-avatar";
import { Brand, FontFamily } from "@/constants/theme";
import {
  useChatContactsViewModel,
  type ChatContact,
  type ChatContactRole,
} from "@/features/messages/useChatContactsViewModel";

type ViewerRole = "rescuer" | "community_user" | null;

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function roleLabel(role: ChatContactRole, viewerRole: ViewerRole): string {
  if (role === "admin") {
    return viewerRole === "rescuer" ? "Dispatcher" : "City Vet team";
  }
  return role === "rescuer" ? "Rescuer" : "Reporter";
}

const ROLE_TONE: Record<
  ChatContactRole,
  { background: string; ink: string; dot: string }
> = {
  admin: {
    background: "rgba(31,122,77,0.12)",
    ink: Brand.moss,
    dot: "#1f7a4d",
  },
  rescuer: {
    background: "rgba(96,124,255,0.14)",
    ink: "#3B5BDB",
    dot: "#607CFF",
  },
  reporter: {
    background: "rgba(180,83,9,0.12)",
    ink: "#9A4A0D",
    dot: "#B45309",
  },
};

function formatRelativeTime(iso: string | null): string | null {
  if (!iso) return null;
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return null;

  const diff = Math.max(0, Date.now() - then);
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;

  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d`;

  const date = new Date(then);
  return `${MONTHS[date.getMonth()]} ${date.getDate()}`;
}

function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] || fullName;
}

function badgeCount(count: number): string {
  return count > 9 ? "9+" : String(count);
}

export default function MessagesScreen() {
  const router = useRouter();
  const { contacts, viewerRole, loading, refreshing, refresh, error, reload } =
    useChatContactsViewModel();
  const isRescuer = viewerRole === "rescuer";
  const [search, setSearch] = useState("");

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return contacts;

    return contacts.filter((contact) => {
      const haystack = [
        contact.fullName,
        contact.lastMessage ?? "",
        roleLabel(contact.role, viewerRole),
        contact.reportCodes.join(" "),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [contacts, search, viewerRole]);

  const openChat = useCallback(
    (contact: ChatContact) => {
      router.push({
        pathname: "/chat/[userId]",
        params: {
          userId: contact.userId,
          name: contact.fullName,
          photo: contact.profilePhotoUrl ?? undefined,
          role: contact.role,
          reports: contact.reportCodes.join(", "),
        },
      });
    },
    [router],
  );

  const quickContacts = search.trim() ? [] : visible.slice(0, 12);

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.flex} edges={["top"]}>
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
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={styles.headerTitle}>Messages</Text>
              <Text style={styles.headerSubtitle}>
                {isRescuer
                  ? "Your dispatcher and field reporters"
                  : "City Vet team and your assigned rescuers"}
              </Text>
            </View>
          </View>

          <View style={styles.searchBar}>
            <SearchIcon size={17} color={Brand.ink55} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search people or messages"
              placeholderTextColor={Brand.ink55}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.searchInput}
              returnKeyType="search"
            />
            {search ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                hitSlop={8}
                onPress={() => setSearch("")}
              >
                <CloseIcon size={15} color={Brand.ink55} />
              </Pressable>
            ) : null}
          </View>

          {quickContacts.length > 0 ? (
            <View style={styles.quickSection}>
              <View style={styles.sectionHead}>
                <Text style={styles.sectionTitle}>People</Text>
                <Text style={styles.sectionHint}>Tap to start a chat</Text>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.quickRow}
              >
                {quickContacts.map((contact) => {
                  const tone = ROLE_TONE[contact.role];
                  return (
                    <Pressable
                      key={contact.userId}
                      accessibilityRole="button"
                      accessibilityLabel={`Chat with ${contact.fullName}`}
                      onPress={() => openChat(contact)}
                      style={({ pressed }) => [
                        styles.quickItem,
                        pressed && styles.pressed,
                      ]}
                    >
                      <View style={styles.quickAvatarWrap}>
                        <UserAvatar
                          uri={contact.profilePhotoUrl}
                          size={56}
                          backgroundColor={tone.background}
                          iconColor={tone.ink}
                        />
                        <View
                          style={[
                            styles.quickRoleDot,
                            { backgroundColor: tone.dot },
                          ]}
                        />
                        <View
                          style={[
                            styles.quickPresenceDot,
                            {
                              backgroundColor: contact.isOnline
                                ? "#3fb87a"
                                : Brand.ink55,
                            },
                          ]}
                        />
                        {contact.unreadCount > 0 ? (
                          <View style={styles.quickUnread}>
                            <Text style={styles.quickUnreadText}>
                              {badgeCount(contact.unreadCount)}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.quickName} numberOfLines={1}>
                        {firstName(contact.fullName)}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          {loading ? (
            <View style={styles.peopleList}>
              {[0, 1, 2, 3].map((index) => (
                <ContactSkeleton key={index} />
              ))}
            </View>
          ) : contacts.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <PawIcon size={20} color={Brand.moss} />
              </View>
              <Text style={styles.emptyTitle}>No conversations yet</Text>
              <Text style={styles.emptyBody}>
                {isRescuer
                  ? "Your dispatcher and the reporters of your assigned reports will appear here."
                  : "The City Vet team and the rescuers assigned to your reports will appear here."}
              </Text>
            </View>
          ) : visible.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No chats found</Text>
              <Text style={styles.emptyBody}>
                Try a different name, role, or message.
              </Text>
            </View>
          ) : (
            <>
              <View style={styles.sectionHead}>
                <Text style={styles.sectionTitle}>Recent</Text>
                <Text style={styles.sectionHint}>
                  {visible.length} conversation{visible.length === 1 ? "" : "s"}
                </Text>
              </View>

              <View style={styles.peopleList}>
                {visible.map((contact) => {
                  const tone = ROLE_TONE[contact.role];
                  const time = formatRelativeTime(contact.lastMessageAt);
                  const unread = contact.unreadCount > 0;

                  return (
                    <Pressable
                      key={contact.userId}
                      accessibilityRole="button"
                      accessibilityLabel={`Chat with ${contact.fullName}`}
                      onPress={() => openChat(contact)}
                      style={({ pressed }) => [
                        styles.contact,
                        unread && styles.contactUnread,
                        pressed && styles.pressed,
                      ]}
                    >
                      <View style={styles.contactAvatarWrap}>
                        <UserAvatar
                          uri={contact.profilePhotoUrl}
                          size={48}
                          backgroundColor={tone.background}
                          iconColor={tone.ink}
                        />
                        <View
                          style={[
                            styles.contactPresenceDot,
                            {
                              backgroundColor: contact.isOnline
                                ? "#3fb87a"
                                : Brand.ink55,
                            },
                          ]}
                        />
                      </View>

                      <View style={styles.contactBody}>
                        <View style={styles.contactTitleRow}>
                          <Text
                            style={[
                              styles.contactName,
                              unread && styles.contactNameUnread,
                            ]}
                            numberOfLines={1}
                          >
                            {contact.fullName}
                          </Text>
                          {time ? (
                            <Text
                              style={[
                                styles.contactTime,
                                unread && styles.contactTimeUnread,
                              ]}
                            >
                              {time}
                            </Text>
                          ) : null}
                        </View>

                        <View style={styles.contactMetaRow}>
                          <View
                            style={[
                              styles.rolePill,
                              { backgroundColor: tone.background },
                            ]}
                          >
                            <View
                              style={[
                                styles.rolePillDot,
                                { backgroundColor: tone.dot },
                              ]}
                            />
                            <Text
                              style={[styles.rolePillText, { color: tone.ink }]}
                            >
                              {roleLabel(contact.role, viewerRole)}
                            </Text>
                          </View>

                          {contact.reportCodes.length > 0 ? (
                            <Text style={styles.reportCode} numberOfLines={1}>
                              {contact.reportCodes[0]}
                              {contact.reportCodes.length > 1
                                ? ` +${contact.reportCodes.length - 1}`
                                : ""}
                            </Text>
                          ) : null}

                          <Text
                            style={[
                              styles.contactPresence,
                              contact.isOnline && styles.contactPresenceOnline,
                            ]}
                          >
                            {contact.isOnline ? "Active now" : "Offline"}
                          </Text>
                        </View>

                        <Text
                          style={[
                            styles.contactPreview,
                            unread && styles.contactPreviewUnread,
                          ]}
                          numberOfLines={1}
                          ellipsizeMode="tail"
                        >
                          {contact.lastMessage
                            ? `${contact.lastMessageMine ? "You: " : ""}${contact.lastMessage}`
                            : "Start a conversation"}
                        </Text>
                      </View>

                      {unread ? (
                        <View style={styles.unreadBadge}>
                          <Text style={styles.unreadBadgeText}>
                            {badgeCount(contact.unreadCount)}
                          </Text>
                        </View>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}

          {error ? <Text style={styles.error}>{error}</Text> : null}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

function ContactSkeleton() {
  return (
    <View style={styles.contact}>
      <Skeleton width={48} height={48} borderRadius={24} />
      <View style={styles.contactBody}>
        <Skeleton width="48%" height={13} borderRadius={6} />
        <Skeleton
          width="32%"
          height={10}
          borderRadius={5}
          style={styles.skeletonMeta}
        />
        <Skeleton
          width="72%"
          height={10}
          borderRadius={5}
          style={styles.skeletonMeta}
        />
      </View>
      <Skeleton width={26} height={26} borderRadius={13} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Brand.paper2,
  },
  flex: {
    flex: 1,
  },
  content: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 140,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 12,
  },
  headerText: {
    flex: 1,
  },
  headerTitle: {
    fontFamily: FontFamily.display,
    fontSize: 38,
    lineHeight: 40,
    letterSpacing: -1,
    color: Brand.ink,
  },
  headerSubtitle: {
    marginTop: 6,
    fontFamily: FontFamily.sans,
    fontSize: 12,
    lineHeight: 17,
    color: Brand.ink55,
  },
  searchBar: {
    marginTop: 16,
    height: 46,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 0,
    fontFamily: FontFamily.sans,
    fontSize: 13,
    color: Brand.ink,
  },
  quickSection: {
    marginTop: 20,
  },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 18,
  },
  sectionTitle: {
    fontFamily: FontFamily.semibold,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: Brand.ink70,
  },
  sectionHint: {
    fontFamily: FontFamily.sans,
    fontSize: 11,
    color: Brand.ink55,
  },
  quickRow: {
    marginTop: 12,
    gap: 16,
    paddingRight: 8,
  },
  quickItem: {
    width: 62,
    alignItems: "center",
  },
  quickAvatarWrap: {
    width: 60,
    height: 60,
    alignItems: "center",
    justifyContent: "center",
  },
  quickRoleDot: {
    position: "absolute",
    right: 3,
    bottom: 3,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: Brand.paper2,
  },
  quickPresenceDot: {
    position: "absolute",
    left: 3,
    bottom: 3,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Brand.paper2,
  },
  quickUnread: {
    position: "absolute",
    right: 0,
    top: 0,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Brand.clay,
    borderWidth: 2,
    borderColor: Brand.paper2,
  },
  quickUnreadText: {
    fontFamily: FontFamily.semibold,
    fontSize: 9.5,
    color: Brand.paper,
  },
  quickName: {
    marginTop: 6,
    maxWidth: 62,
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: Brand.ink,
    textAlign: "center",
  },
  peopleList: {
    marginTop: 12,
    gap: 8,
  },
  contact: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
  },
  contactUnread: {
    borderColor: "rgba(31,122,77,0.28)",
    backgroundColor: "#f7fcf8",
  },
  contactBody: {
    flex: 1,
  },
  contactAvatarWrap: {
    width: 48,
    height: 48,
  },
  contactPresenceDot: {
    position: "absolute",
    right: -1,
    bottom: -1,
    width: 13,
    height: 13,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: Brand.paper,
  },
  contactPresence: {
    marginLeft: "auto",
    fontFamily: FontFamily.medium,
    fontSize: 9.5,
    color: Brand.ink55,
  },
  contactPresenceOnline: {
    color: "#1F7A4D",
  },
  contactTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  contactName: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: Brand.ink,
  },
  contactNameUnread: {
    fontFamily: FontFamily.semibold,
  },
  contactTime: {
    fontFamily: FontFamily.sans,
    fontSize: 10.5,
    color: Brand.ink55,
  },
  contactTimeUnread: {
    fontFamily: FontFamily.medium,
    color: Brand.moss,
  },
  contactMetaRow: {
    marginTop: 5,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  rolePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  rolePillDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  rolePillText: {
    fontFamily: FontFamily.medium,
    fontSize: 9.5,
    letterSpacing: 0.2,
  },
  reportCode: {
    flexShrink: 1,
    fontFamily: FontFamily.sans,
    fontSize: 10,
    color: Brand.ink55,
  },
  contactPreview: {
    marginTop: 5,
    fontFamily: FontFamily.sans,
    fontSize: 12,
    lineHeight: 16,
    color: Brand.ink55,
  },
  contactPreviewUnread: {
    fontFamily: FontFamily.medium,
    color: Brand.ink70,
  },
  unreadBadge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Brand.clay,
  },
  unreadBadgeText: {
    fontFamily: FontFamily.semibold,
    fontSize: 10,
    color: Brand.paper,
  },
  error: {
    marginTop: 14,
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: "#B4462F",
  },
  emptyCard: {
    marginTop: 22,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    padding: 20,
    gap: 6,
  },
  emptyIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(31,122,77,0.10)",
    marginBottom: 4,
  },
  emptyTitle: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: Brand.ink,
  },
  emptyBody: {
    fontFamily: FontFamily.sans,
    fontSize: 12.5,
    lineHeight: 19,
    color: Brand.ink55,
  },
  skeletonMeta: {
    marginTop: 6,
  },
  pressed: {
    opacity: 0.7,
  },
});
