import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

import { messagingDataSource } from "@/data";
import type { MessagingDataSource } from "@/data/messaging-gateway";
import type { ChatMessage, ChatThread } from "@/domain/messaging";
import { usePresenceHeartbeat } from "@/hooks/use-presence-heartbeat";

const POLL_MS = 1500;
/** Wait this long for the live stream before falling back to polling. */
const STREAM_GRACE_MS = 800;

interface Options {
  messages?: MessagingDataSource;
}

/**
 * Loads one direct chat and keeps it fresh while the screen is focused.
 * Live updates arrive over SSE; polling only runs as a fallback. Outgoing
 * messages are shown immediately and delivered in order in the background,
 * so the composer never waits on the network.
 */
export function useChatViewModel(
  contactUserId: string,
  contactName?: string,
  contactPhotoUrl?: string | null,
  { messages = messagingDataSource }: Options = {},
) {
  usePresenceHeartbeat(messages);
  const [thread, setThread] = useState<ChatThread | null>(null);
  const [items, setItems] = useState<ChatMessage[]>([]);
  const [pending, setPending] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const inFlight = useRef(false);
  const streamLive = useRef(false);
  const pendingCount = useRef(0);
  const failures = useRef(0);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const itemsRef = useRef<ChatMessage[]>([]);
  const threadIdRef = useRef<string | null>(null);
  const lastTypingSent = useRef(0);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const applyThread = useCallback((next: ChatThread) => {
    threadIdRef.current = next.id;
    setThread(next);
    setItems(next.messages);
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      const tick = async () => {
        if (inFlight.current || streamLive.current || pendingCount.current > 0) {
          return;
        }
        inFlight.current = true;
        try {
          const next = await messages.loadThread(contactUserId);
          if (active) {
            failures.current = 0;
            if (next) applyThread(next);
            setReady(true);
            setLoadError(null);
          }
        } catch {
          // A single failed poll is often transient; only surface repeated
          // failures so the screen doesn't flash an error while connecting.
          if (active) {
            failures.current += 1;
            if (failures.current >= 2) {
              setLoadError("Couldn't load this chat.");
            }
          }
        } finally {
          inFlight.current = false;
          if (active) setLoading(false);
        }
      };

      // Live push is the primary source; polling is only a fallback.
      const unsubscribe = messages.subscribeThread?.(contactUserId, {
        onLive: () => {
          if (!active) return;
          streamLive.current = true;
          failures.current = 0;
          setReady(true);
          setLoading(false);
          setLoadError(null);
        },
        onThread: (next) => {
          if (!active) return;
          streamLive.current = true;
          failures.current = 0;
          applyThread(next);
          setReady(true);
          setLoading(false);
          setLoadError(null);
          // Only mark read while the app is actually in front of the person.
          // A focused chat can still be backgrounded or locked.
          if (AppState.currentState === "active") {
            void messages.markThreadRead?.(contactUserId).catch(() => {});
          }
        },
        onDisconnect: () => {
          streamLive.current = false;
        },
      });

      const fallback = setTimeout(() => {
        if (!streamLive.current) void tick();
      }, STREAM_GRACE_MS);
      const timer = setInterval(() => void tick(), POLL_MS);
      // Returning to the app makes the open chat visible again, so the
      // messages that arrived while it was backgrounded are now read.
      const appState = AppState.addEventListener("change", (state) => {
        if (state === "active" && active) {
          void messages.markThreadRead?.(contactUserId).catch(() => {});
        }
      });

      return () => {
        active = false;
        clearTimeout(fallback);
        clearInterval(timer);
        appState.remove();
        streamLive.current = false;
        unsubscribe?.();
      };
    }, [applyThread, contactUserId, messages]),
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const next = await messages.loadThread(contactUserId);
      if (next) applyThread(next);
      setLoadError(null);
    } catch {
      setLoadError("Couldn't load this chat.");
    } finally {
      setRefreshing(false);
    }
  }, [applyThread, contactUserId, messages]);

  /** Throttled typing signal; the indicator expires on its own. */
  const typing = useCallback(() => {
    const conversationId = threadIdRef.current;
    if (!conversationId) return;
    const now = Date.now();
    if (now - lastTypingSent.current < 2_000) return;
    lastTypingSent.current = now;
    void messages.touchTyping?.(conversationId).catch(() => {
      // Best-effort; the next keystroke retries.
    });
  }, [messages]);

  const send = useCallback(
    (raw: string) => {
      const body = raw.trim();
      if (!body) return false;

      const optimistic: ChatMessage = {
        id: `pending-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        body,
        sentAt: new Date().toISOString(),
        mine: true,
        senderName: "You",
        senderRole: "rescuer",
        attachmentUrl: null,
        status: "sending",
        seen: false,
      };
      setError(null);
      setPending((current) => [...current, optimistic]);
      pendingCount.current += 1;

      // Deliver in order without blocking the composer. Once the thread exists,
      // reply on its conversation id (much lighter than re-resolving the contact
      // on every message); fall back to `startThread` if that fails or reopens.
      queue.current = queue.current.then(async () => {
        try {
          const conversationId = threadIdRef.current;
          if (conversationId) {
            try {
              const saved = await messages.sendReply(conversationId, body);
              setItems((current) =>
                current.some((item) => item.id === saved.id)
                  ? current
                  : [...current, saved],
              );
              return;
            } catch {
              // Closed or stale thread: fall through to startThread, which
              // reopens it and returns the full conversation.
            }
          }

          const created = await messages.startThread(contactUserId, body);
          applyThread(created);
        } catch (cause) {
          setError(
            cause instanceof Error && cause.message
              ? cause.message
              : "Couldn't send that message. Try again.",
          );
        } finally {
          setPending((current) =>
            current.filter((item) => item.id !== optimistic.id),
          );
          pendingCount.current -= 1;
        }
      });

      return true;
    },
    [applyThread, contactUserId, messages],
  );

  const deleteMessage = useCallback(
    async (messageId: string, scope: "me" | "everyone") => {
      const previous = itemsRef.current;
      setItems((current) =>
        scope === "me"
          ? current.filter((item) => item.id !== messageId)
          : current.map((item) =>
              item.id === messageId ? { ...item, isDeleted: true } : item,
            ),
      );
      setPending((current) =>
        current.filter((item) => item.id !== messageId),
      );

      try {
        await messages.deleteMessage(messageId, scope);
        return true;
      } catch {
        setItems(previous);
        setError("Couldn't delete that message. Try again.");
        return false;
      }
    },
    [messages],
  );

  return {
    contactName: thread?.contactName ?? contactName ?? "Chat",
    contactPhotoUrl: thread?.contactPhotoUrl ?? contactPhotoUrl ?? null,
    contactOnline: thread?.contactOnline ?? false,
    contactLastSeenAt: thread?.contactLastSeenAt ?? null,
    contactTyping: thread?.contactTyping ?? false,
    messages: pending.length > 0 ? [...items, ...pending] : items,
    loading,
    ready,
    refreshing,
    refresh,
    error,
    loadError,
    send,
    typing,
    deleteMessage,
  };
}
