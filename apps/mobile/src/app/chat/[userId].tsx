import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState, type ElementRef } from "react";
import {
  Animated,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { BackButton } from "@/components/back-button";
import { CheckIcon, PaletteIcon, SendIcon } from "@/components/icons";
import { Skeleton } from "@/components/skeleton";
import { UserAvatar } from "@/components/user-avatar";
import { Brand, FontFamily } from "@/constants/theme";
import { loadChatBackground, saveChatBackground } from "@/data/chat-background-storage";
import {
  CHAT_BACKGROUNDS,
  DEFAULT_CHAT_BACKGROUND_ID,
  findChatBackground,
  type ChatBackground,
  type ChatBackgroundId,
} from "@/domain/chat-backgrounds";
import type { ChatMessage } from "@/domain/messaging";
import { useChatViewModel } from "@/features/messages/useChatViewModel";

function timeLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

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

function dayLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  const startOf = (value: Date) =>
    new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const today = startOf(new Date());
  const day = startOf(date);
  const diff = Math.round((today - day) / 86_400_000);

  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return `${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

function dayKey(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

export default function ChatScreen() {
  const router = useRouter();
  const { userId, name, photo } = useLocalSearchParams<{
    userId: string;
    name?: string;
    photo?: string;
    role?: string;
  }>();
  const {
    contactName,
    contactPhotoUrl,
    contactOnline,
    contactTyping,
    messages,
    loading,
    ready,
    refreshing,
    refresh,
    error,
    loadError,
    send,
    typing,
    deleteMessage,
  } = useChatViewModel(userId, name, photo);
  const [body, setBody] = useState("");
  const [selected, setSelected] = useState<ChatMessage | null>(null);
  const [backgroundId, setBackgroundId] =
    useState<ChatBackgroundId>(DEFAULT_CHAT_BACKGROUND_ID);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const scrollRef = useRef<ElementRef<typeof ScrollView>>(null);

  const background = findChatBackground(backgroundId);
  const palette = background.bubble;
  const chrome = background.chrome;

  useEffect(() => {
    let active = true;
    void loadChatBackground(userId).then((saved) => {
      if (active && saved) setBackgroundId(saved);
    });
    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    const timer = setTimeout(() => scrollRef.current?.scrollToEnd(), 80);
    return () => clearTimeout(timer);
  }, [messages.length, contactTyping]);

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () =>
      setKeyboardVisible(true),
    );
    const hide = Keyboard.addListener("keyboardDidHide", () =>
      setKeyboardVisible(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const submit = () => {
    const text = body.trim();
    if (!text) return;
    setBody("");
    send(text);
  };

  const chooseBackground = (id: ChatBackgroundId) => {
    setBackgroundId(id);
    setPickerOpen(false);
    void saveChatBackground(userId, id);
  };

  const canSend = body.trim().length > 0;

  return (
    <View style={[styles.root, { backgroundColor: background.colors[0] }]}>
      <SafeAreaView
        style={styles.flex}
        edges={keyboardVisible ? ["top"] : ["top", "bottom"]}
      >
        <View style={styles.screen}>
          <LinearGradient
            colors={background.colors}
            style={StyleSheet.absoluteFill}
          />
          <View pointerEvents="none" style={styles.threadGlow} />

          <View style={[styles.header, { backgroundColor: "transparent" }]}>
            <BackButton
              onPress={() => router.back()}
              label="Back to messages"
              color={chrome.ink}
              backgroundColor={chrome.surface}
              borderColor={chrome.border}
            />

            <View style={styles.headerIdentity}>
              <View style={styles.avatarWrap}>
                <UserAvatar
                  uri={contactPhotoUrl}
                  size={40}
                  backgroundColor={chrome.accent}
                  iconColor={chrome.accentInk}
                />
                {contactOnline ? (
                  <View
                    style={[
                      styles.presenceDot,
                      {
                        borderColor: background.colors[0],
                        backgroundColor: "#3fb87a",
                      },
                    ]}
                  />
                ) : null}
              </View>

              <View style={styles.headerBody}>
                <Text
                  style={[styles.headerName, { color: chrome.ink }]}
                  numberOfLines={1}
                >
                  {contactName}
                </Text>
                <Text
                  style={[
                    styles.headerMeta,
                    {
                      color: contactOnline ? chrome.accent : chrome.meta,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {contactOnline ? "Active now" : "Offline"}
                </Text>
              </View>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Change chat background"
              hitSlop={8}
              onPress={() => setPickerOpen(true)}
              style={({ pressed }) => [
                styles.headerAction,
                {
                  backgroundColor: `${chrome.accent}1f`,
                  borderColor: `${chrome.accent}33`,
                },
                pressed && styles.pressed,
              ]}
            >
              <PaletteIcon size={18} color={chrome.accent} />
            </Pressable>
          </View>

          <KeyboardAvoidingView
            style={styles.flex}
            behavior="padding"
            keyboardVerticalOffset={0}
          >
            <ScrollView
              ref={scrollRef}
              style={styles.flex}
              contentContainerStyle={styles.thread}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={refresh}
                  tintColor={chrome.accent}
                  colors={[chrome.accent]}
                  progressBackgroundColor={chrome.surface}
                />
              }
            >
              {!ready && messages.length === 0 ? (
                loading || !loadError ? (
                  <ChatSkeleton />
                ) : (
                  <View style={styles.center}>
                    <Text style={[styles.loadError, { color: chrome.meta }]}>
                      {loadError}
                    </Text>
                  </View>
                )
              ) : messages.length === 0 ? (
                <View style={styles.intro}>
                  <View style={styles.introAvatarWrap}>
                    <UserAvatar
                      uri={contactPhotoUrl}
                      size={68}
                      backgroundColor={chrome.accent}
                      iconColor={chrome.accentInk}
                    />
                  </View>
                  <Text style={[styles.introTitle, { color: chrome.ink }]}>
                    {contactName}
                  </Text>
                  <Text style={[styles.introBody, { color: chrome.meta }]}>
                    Say hello. Messages update as they reply.
                  </Text>
                </View>
              ) : (
                <>
                  {messages.map((message, index) => {
                  const currentDay = dayKey(message.sentAt);
                  const previousDay =
                    index > 0 ? dayKey(messages[index - 1].sentAt) : null;

                  return (
                    <View key={message.id}>
                      {currentDay !== previousDay ? (
                        <View style={styles.dayDivider}>
                          <View
                            style={[
                              styles.dayChip,
                              {
                                backgroundColor: chrome.dayChip,
                                borderColor: chrome.border,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.dayChipText,
                                { color: chrome.dayChipInk },
                              ]}
                            >
                              {dayLabel(message.sentAt)}
                            </Text>
                          </View>
                        </View>
                      ) : null}

                      <Bubble
                        message={message}
                        palette={palette}
                        onLongPress={
                          message.isDeleted || message.status === "sending"
                            ? undefined
                            : () => setSelected(message)
                        }
                      />
                    </View>
                  );
                })}
                  {contactTyping ? <TypingBubble palette={palette} /> : null}
                </>
              )}
            </ScrollView>

            {error ? <Text style={styles.error}>{error}</Text> : null}

          <View
            style={[
              styles.composer,
              keyboardVisible && { paddingBottom: 16 },
            ]}
          >
            <View style={styles.composeRow}>
              <TextInput
                value={body}
                onChangeText={(text) => {
                  setBody(text);
                  if (text.trim()) typing();
                }}
                placeholder="Write a message…"
                placeholderTextColor={chrome.placeholder}
                multiline
                style={[
                  styles.input,
                  {
                    color: chrome.ink,
                    backgroundColor: chrome.surface,
                    borderColor: chrome.border,
                  },
                ]}
              />

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Send message"
                disabled={!canSend}
                onPress={() => void submit()}
                style={({ pressed }) => [
                  styles.sendButton,
                  { backgroundColor: chrome.accent },
                  !canSend && styles.sendDisabled,
                  pressed && canSend && styles.pressed,
                ]}
              >
                <SendIcon size={17} color={chrome.accentInk} />
              </Pressable>
            </View>

            <View style={styles.composeFooter}>
              <View
                style={[styles.deliveryDot, { backgroundColor: chrome.accent }]}
              />
              <Text style={[styles.composeHint, { color: chrome.meta }]}>
                Sending to {contactName}
              </Text>
            </View>
          </View>
          </KeyboardAvoidingView>
        </View>
      </SafeAreaView>

      <Modal
        visible={pickerOpen}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setPickerOpen(false)}
      >
        <Pressable
          style={styles.sheetBackdrop}
          onPress={() => setPickerOpen(false)}
        >
          <Pressable
            onPress={(event) => event.stopPropagation()}
            style={styles.sheet}
          >
            <Text style={styles.sheetTitle}>Chat background</Text>
            <Text style={styles.sheetSubtitle}>
              Pick a look for this conversation. It is remembered on this device.
            </Text>

            <View style={styles.swatchGrid}>
              {CHAT_BACKGROUNDS.map((option) => {
                const active = option.id === backgroundId;
                return (
                  <Pressable
                    key={option.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Use ${option.label} background`}
                    accessibilityState={{ selected: active }}
                    onPress={() => chooseBackground(option.id)}
                    style={({ pressed }) => [
                      styles.swatch,
                      active && styles.swatchActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <LinearGradient
                      colors={option.colors}
                      style={styles.swatchPreview}
                    >
                      <View
                        style={[
                          styles.swatchBubble,
                          { backgroundColor: option.bubble.incoming },
                        ]}
                      />
                      <View
                        style={[
                          styles.swatchBubble,
                          styles.swatchBubbleMine,
                          { backgroundColor: option.bubble.outgoing },
                        ]}
                      />
                    </LinearGradient>

                    <View style={styles.swatchLabelRow}>
                      <Text style={styles.swatchLabel}>{option.label}</Text>
                      {active ? (
                        <CheckIcon size={13} color={Brand.moss} />
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={() => setPickerOpen(false)}
              style={({ pressed }) => [
                styles.sheetCancel,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.sheetCancelText}>Done</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={selected !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setSelected(null)}
      >
        <Pressable style={styles.sheetBackdrop} onPress={() => setSelected(null)}>
          <Pressable
            onPress={(event) => event.stopPropagation()}
            style={styles.sheet}
          >
            <Text style={styles.sheetTitle}>Delete message</Text>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                const id = selected?.id;
                setSelected(null);
                if (id) void deleteMessage(id, "me");
              }}
              style={({ pressed }) => [
                styles.sheetOption,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.sheetOptionText}>Delete for me</Text>
            </Pressable>

            {selected?.mine ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  const id = selected?.id;
                  setSelected(null);
                  if (id) void deleteMessage(id, "everyone");
                }}
                style={({ pressed }) => [
                  styles.sheetOption,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.sheetOptionText, styles.sheetDestructive]}>
                  Delete for everyone
                </Text>
              </Pressable>
            ) : null}

            <Pressable
              accessibilityRole="button"
              onPress={() => setSelected(null)}
              style={({ pressed }) => [
                styles.sheetCancel,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.sheetCancelText}>Cancel</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function ChatSkeleton() {
  return (
    <View style={styles.chatSkeleton}>
      <Skeleton width="64%" height={46} borderRadius={18} />
      <Skeleton
        width="48%"
        height={46}
        borderRadius={18}
        style={styles.skeletonMine}
      />
      <Skeleton width="72%" height={46} borderRadius={18} />
      <Skeleton
        width="38%"
        height={46}
        borderRadius={18}
        style={styles.skeletonMine}
      />
      <Skeleton width="56%" height={46} borderRadius={18} />
    </View>
  );
}

function Bubble({
  message,
  palette,
  onLongPress,
}: {
  message: ChatMessage;
  palette: ChatBackground["bubble"];
  onLongPress?: () => void;
}) {
  const mine = message.mine;

  return (
    <View style={[styles.bubbleRow, mine && styles.bubbleRowMine]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Message options"
        delayLongPress={350}
        onLongPress={onLongPress}
        style={[
          styles.bubble,
          mine ? styles.bubbleMine : styles.bubbleTheirs,
          {
            backgroundColor: mine ? palette.outgoing : palette.incoming,
            borderColor: mine ? palette.outgoing : palette.incomingBorder,
          },
        ]}
      >
        <Text
          style={[
            styles.bubbleText,
            { color: mine ? "#f4fbf5" : palette.text },
            message.isDeleted && styles.bubbleDeleted,
          ]}
        >
          {message.isDeleted ? "This message was deleted" : message.body}
        </Text>
        <Text
          style={[
            styles.bubbleTime,
            { color: mine ? "rgba(244,251,245,0.72)" : palette.meta },
          ]}
        >
          {message.status === "sending"
            ? "Sending…"
            : mine
              ? `${timeLabel(message.sentAt)} · ${
                  message.seen ? "Seen" : "Sent"
                }`
              : timeLabel(message.sentAt)}
        </Text>
      </Pressable>
    </View>
  );
}

function TypingBubble({ palette }: { palette: ChatBackground["bubble"] }) {
  const dots = useRef([
    new Animated.Value(0.3),
    new Animated.Value(0.3),
    new Animated.Value(0.3),
  ]).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.stagger(
        150,
        dots.map((dot) =>
          Animated.sequence([
            Animated.timing(dot, {
              toValue: 1,
              duration: 260,
              useNativeDriver: true,
            }),
            Animated.timing(dot, {
              toValue: 0.3,
              duration: 260,
              useNativeDriver: true,
            }),
          ]),
        ),
      ),
    );
    loop.start();
    return () => loop.stop();
  }, [dots]);

  return (
    <View style={styles.typingRow}>
      <View
        style={[
          styles.typingBubble,
          {
            backgroundColor: palette.incoming,
            borderColor: palette.incomingBorder,
          },
        ]}
      >
        {dots.map((dot, index) => (
          <Animated.View
            key={index}
            style={[
              styles.typingDot,
              { backgroundColor: palette.meta, opacity: dot },
            ]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {    flex: 1,
    backgroundColor: Brand.paper2,
  },
  flex: {
    flex: 1,
  },
  screen: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingBottom: 12,
  },
  headerIdentity: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  avatarWrap: {
    width: 40,
    height: 40,
  },
  presenceDot: {
    position: "absolute",
    right: -1,
    bottom: -1,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#3fb87a",
    borderWidth: 2,
    borderColor: Brand.paper,
  },
  headerBody: {
    flex: 1,
  },
  headerName: {
    fontFamily: FontFamily.semibold,
    fontSize: 15,
    color: Brand.ink,
  },
  headerMeta: {
    marginTop: 1,
    fontFamily: FontFamily.sans,
    fontSize: 11,
    color: Brand.ink55,
  },
  headerAction: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(22,96,59,0.08)",
    borderWidth: 1,
    borderColor: "rgba(22,96,59,0.12)",
  },
  threadGlow: {
    position: "absolute",
    top: -80,
    right: -60,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: "rgba(255,255,255,0.35)",
  },
  thread: {
    flexGrow: 1,
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 20,
    gap: 8,
  },
  center: {
    paddingVertical: 40,
    alignItems: "center",
  },
  chatSkeleton: { gap: 8, paddingTop: 4 },
  skeletonMine: { alignSelf: "flex-end" },
  loadError: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: Brand.ink55,
  },
  intro: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 40,
    gap: 6,
  },
  introAvatarWrap: {
    marginBottom: 8,
    padding: 4,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.5)",
  },
  introTitle: {
    fontFamily: FontFamily.semibold,
    fontSize: 16,
    color: Brand.ink,
  },
  introBody: {
    maxWidth: 240,
    textAlign: "center",
    fontFamily: FontFamily.sans,
    fontSize: 12.5,
    lineHeight: 19,
    color: Brand.ink70,
  },
  dayDivider: {
    alignItems: "center",
    marginVertical: 10,
  },
  dayChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.72)",
    borderWidth: 1,
    borderColor: "rgba(16,36,26,0.06)",
  },
  dayChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 10.5,
    letterSpacing: 0.2,
    color: Brand.ink70,
  },
  bubbleRow: {
    flexDirection: "row",
    justifyContent: "flex-start",
  },
  bubbleRowMine: {
    justifyContent: "flex-end",
  },
  bubble: {
    maxWidth: "80%",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderWidth: 1,
  },
  bubbleTheirs: {
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderBottomRightRadius: 18,
    borderBottomLeftRadius: 6,
  },
  typingRow: {
    flexDirection: "row",
    justifyContent: "flex-start",
    paddingTop: 2,
  },
  typingBubble: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderBottomRightRadius: 18,
    borderBottomLeftRadius: 6,
  },
  typingDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  bubbleMine: {
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderBottomRightRadius: 6,
    borderBottomLeftRadius: 18,
  },
  bubbleText: {
    fontFamily: FontFamily.sans,
    fontSize: 14,
    lineHeight: 20,
  },
  bubbleDeleted: {
    fontStyle: "italic",
    opacity: 0.7,
  },
  bubbleTime: {
    marginTop: 4,
    alignSelf: "flex-end",
    fontFamily: FontFamily.sans,
    fontSize: 9.5,
  },
  error: {
    paddingHorizontal: 18,
    paddingBottom: 8,
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: "#B4462F",
  },
  composer: {
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 8,
  },
  composeRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 130,
    paddingTop: 11,
    paddingBottom: 11,
    paddingHorizontal: 15,
    borderRadius: 22,
    borderWidth: 1,
    fontFamily: FontFamily.sans,
    fontSize: 15,
    lineHeight: 20,
    textAlignVertical: "top",
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Brand.moss,
  },
  sendDisabled: {
    opacity: 0.42,
  },
  composeFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Brand.line,
  },
  deliveryDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#3fb87a",
  },
  composeHint: {
    flex: 1,
    fontFamily: FontFamily.sans,
    fontSize: 10.5,
    color: Brand.ink55,
  },
  pressed: {
    opacity: 0.7,
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: "rgba(8, 20, 14, 0.5)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  sheet: {
    width: "100%",
    maxWidth: 400,
    borderRadius: 24,
    backgroundColor: Brand.paper,
    padding: 16,
    gap: 6,
  },
  sheetTitle: {
    paddingHorizontal: 8,
    paddingTop: 4,
    fontFamily: FontFamily.semibold,
    fontSize: 16,
    color: Brand.ink,
  },
  sheetSubtitle: {
    paddingHorizontal: 8,
    paddingBottom: 8,
    fontFamily: FontFamily.sans,
    fontSize: 12,
    lineHeight: 17,
    color: Brand.ink55,
  },
  swatchGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 4,
    marginBottom: 6,
  },
  swatch: {
    width: "48%",
    borderRadius: 16,
    padding: 8,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper2,
  },
  swatchActive: {
    borderColor: Brand.moss,
    backgroundColor: "rgba(22,96,59,0.06)",
  },
  swatchPreview: {
    height: 74,
    borderRadius: 11,
    padding: 8,
    justifyContent: "flex-end",
    gap: 4,
    overflow: "hidden",
  },
  swatchBubble: {
    width: "68%",
    height: 10,
    borderRadius: 5,
  },
  swatchBubbleMine: {
    alignSelf: "flex-end",
  },
  swatchLabelRow: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 2,
  },
  swatchLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: Brand.ink,
  },
  sheetOption: {
    height: 48,
    paddingHorizontal: 12,
    borderRadius: 14,
    justifyContent: "center",
    backgroundColor: Brand.paper2,
  },
  sheetOptionText: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: Brand.ink,
  },
  sheetDestructive: {
    color: "#B4462F",
  },
  sheetCancel: {
    marginTop: 4,
    height: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetCancelText: {
    fontFamily: FontFamily.medium,
    fontSize: 13.5,
    color: Brand.ink55,
  },
});
