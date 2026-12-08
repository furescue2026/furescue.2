"use client";

import { ArrowLeft, Send, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { UserAvatar } from "@/components/ui/user-avatar";
import { usePresenceHeartbeat } from "@/hooks/use-presence-heartbeat";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

interface DirectMessage {
  id: string;
  body: string;
  senderUserId: string;
  sentAt: string;
  isDeleted: boolean;
  attachmentUrl: string | null;
  seen: boolean;
}

interface DirectConversation {
  id: string;
  participants: {
    userId: string;
    isOnline: boolean;
    lastSeenAt: string | null;
    isTyping: boolean;
  }[];
  messages: DirectMessage[];
}

interface DirectChatProps {
  currentUserId: string;
  contact: {
    id: string;
    name: string;
    photo: string | null;
    online?: boolean;
  };
  onClose?: () => void;
  /** Hide the back/close controls when the chat sits in a split pane. */
  embedded?: boolean;
  /** Mobile-only back button that returns to the chat list. */
  onBack?: () => void;
  className?: string;
}

function timeLabel(iso: string) {
  return new Intl.DateTimeFormat("en-PH", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Manila",
  }).format(new Date(iso));
}

/** Resident chat screen: loads the direct thread and sends messages. */
export function DirectChat({
  currentUserId,
  contact,
  onClose,
  embedded = false,
  onBack,
  className,
}: DirectChatProps) {
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [contactOnline, setContactOnline] = useState(contact.online ?? false);
  const [contactTyping, setContactTyping] = useState(false);
  const [loading, setLoading] = useState(true);
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const hasThread = useRef(false);
  const conversationIdRef = useRef<string | null>(null);
  // Sends are queued in the background so the composer never waits for the
  // network and the next message can be typed immediately.
  const sendQueue = useRef<Promise<void>>(Promise.resolve());
  const lastTypingSent = useRef(0);

  usePresenceHeartbeat();

  useEffect(() => {
    let cancelled = false;
    let reloadTimer: number | null = null;
    let stopBroadcast: (() => void) | null = null;

    function applyConversation(conversation: DirectConversation | null) {
      if (cancelled) return;
      setLoading(false);
      if (!conversation) return;
      hasThread.current = true;
      conversationIdRef.current = conversation.id;
      const other = conversation.participants.find(
        (participant) => participant.userId === contact.id,
      );
      if (other) {
        setContactOnline(other.isOnline);
        setContactTyping(other.isTyping);
      }
      setLoadError(null);
      setMessages((current) => {
        const pending = current.filter((message) =>
          message.id.startsWith("pending-"),
        );
        return [...conversation.messages, ...pending];
      });
    }

    async function load() {
      try {
        const res = await fetch(
          `/api/messages/direct?userId=${encodeURIComponent(contact.id)}`,
          { cache: "no-store" },
        );
        const json = await res.json();
        if (cancelled) return;
        if (!res.ok || !json.ok) {
          throw new Error(json?.error?.message ?? "Could not load this chat");
        }
        applyConversation(json.data as DirectConversation | null);
      } catch (cause) {
        if (!cancelled && !hasThread.current) {
          setLoadError(
            cause instanceof Error ? cause.message : "Could not load this chat",
          );
          setLoading(false);
        }
      }
    }

    // Coalesce bursts so one save never triggers several threads at once.
    function scheduleReload() {
      if (reloadTimer !== null) window.clearTimeout(reloadTimer);
      reloadTimer = window.setTimeout(() => {
        reloadTimer = null;
        void load();
      }, 120);
    }

    void load();

    // Supabase Realtime broadcast is the only live path; messages are pushed by
    // the server after every send, so no polling is needed.
    try {
      const supabase = createSupabaseBrowserClient();
      const channel = supabase
        .channel("admin-realtime")
        .on("broadcast", { event: "change" }, (message) => {
          const payload = message.payload as
            | {
                table?: string;
                conversationId?: string;
                message?: DirectMessage;
              }
            | undefined;
          const table = payload?.table;
          if (
            table &&
            !["messages", "conversations", "conversation_participants", "typing"].includes(
              table,
            )
          ) {
            return;
          }

          const incoming = payload?.message;
          const activeId = conversationIdRef.current;
          if (
            incoming &&
            payload?.conversationId &&
            activeId &&
            payload.conversationId === activeId
          ) {
            // Render the pushed message immediately; the POST response already
            // handles our own copy, so only append the other person's.
            if (incoming.senderUserId === currentUserId) return;
            setMessages((current) =>
              current.some((item) => item.id === incoming.id)
                ? current
                : [...current, incoming],
            );
            setLoading(false);
            return;
          }

          scheduleReload();
        })
        .subscribe();
      stopBroadcast = () => {
        void supabase.removeChannel(channel);
      };
    } catch {
      // Without Supabase config the thread still loads and sends on open.
    }

    function onVisibilityChange() {
      if (document.visibilityState === "visible") scheduleReload();
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    // Presence changes are not broadcast, so refresh the header status while
    // the chat stays open. This also keeps typing and Seen receipts fresh.
    const presenceTimer = window.setInterval(() => scheduleReload(), 4_000);

    return () => {
      cancelled = true;
      if (reloadTimer !== null) window.clearTimeout(reloadTimer);
      window.clearInterval(presenceTimer);
      stopBroadcast?.();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [contact.id]);

  useEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTo({ top: node.scrollHeight, behavior: "smooth" });
  }, [messages.length, contactTyping]);

  function notifyTyping() {
    const activeId = conversationIdRef.current;
    if (!activeId) return;
    const now = Date.now();
    if (now - lastTypingSent.current < 2_000) return;
    lastTypingSent.current = now;
    void fetch(`/api/messages/conversations/${activeId}/typing`, {
      method: "POST",
      cache: "no-store",
    }).catch(() => {
      // Typing is best-effort and expires on its own.
    });
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const text = body.trim();
    if (!text) return;

    setBody("");
    setError(null);

    const temporary: DirectMessage = {
      id: `pending-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      body: text,
      senderUserId: currentUserId,
      sentAt: new Date().toISOString(),
      isDeleted: false,
      attachmentUrl: null,
      seen: false,
    };
    setMessages((previous) => [...previous, temporary]);

    const send = async () => {
      try {
        const activeId = conversationIdRef.current;

        if (!activeId) {
          // First message starts the thread; queued sends reuse its id.
          const res = await fetch("/api/messages/direct", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ userId: contact.id, body: text }),
          });
          const json = await res.json();
          if (!res.ok || !json.ok) {
            throw new Error(json?.error?.message ?? "Could not send that message");
          }

          const conversation = json.data as DirectConversation;
          conversationIdRef.current = conversation.id;
          setMessages((previous) => {
            const stillSending = previous.filter(
              (message) =>
                message.id !== temporary.id && message.id.startsWith("pending-"),
            );
            return [...conversation.messages, ...stillSending];
          });
          return;
        }

        const res = await fetch(
          `/api/messages/conversations/${activeId}/messages`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ body: text }),
          },
        );
        const json = await res.json();
        if (!res.ok || !json.ok) {
          throw new Error(json?.error?.message ?? "Could not send that message");
        }

        const saved = json.data as DirectMessage;
        setMessages((previous) =>
          previous.map((message) =>
            message.id === temporary.id ? saved : message,
          ),
        );
      } catch (cause) {
        setMessages((previous) =>
          previous.filter((message) => message.id !== temporary.id),
        );
        setError(
          cause instanceof Error
            ? cause.message
            : "Could not send that message",
        );
      }
    };

    sendQueue.current = sendQueue.current.then(send);
  }

  return (
    <div
      className={
        className ??
        "flex h-[calc(100dvh-8.5rem)] min-h-[520px] flex-col overflow-hidden rounded-2xl border border-ink/[0.07] bg-white shadow-[0_1px_2px_rgba(20,30,25,0.04),0_12px_32px_-20px_rgba(20,30,25,0.2)]"
      }
    >
      <header className="flex items-center gap-2.5 border-b border-ink/[0.07] px-3.5 py-2.5">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to chats"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink/60 transition-colors hover:bg-ink/[0.05] hover:text-ink lg:hidden"
          >
            <ArrowLeft className="h-4.5 w-4.5" strokeWidth={1.9} />
          </button>
        )}
        {!onClose && !embedded && (
          <Link
            href="/messages"
            aria-label="Back to chats"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink/60 transition-colors hover:bg-ink/[0.05] hover:text-ink"
          >
            <ArrowLeft className="h-4.5 w-4.5" strokeWidth={1.9} />
          </Link>
        )}
        <div className="relative shrink-0">
          <UserAvatar
            src={contact.photo}
            className="h-9 w-9"
            fallbackClassName="bg-clay/15 text-clay"
            iconClassName="h-4 w-4"
          />
          <span
            aria-hidden="true"
            className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white ${
              contactOnline ? "bg-[#3fb87a]" : "bg-ink/25"
            }`}
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[0.875rem] font-semibold leading-tight text-ink">
            {contact.name}
          </p>
          <p
            className={`mt-0.5 text-[0.75rem] ${
              contactOnline ? "text-[#1F7A4D]" : "text-ink/45"
            }`}
          >
            {contactOnline ? "Active now" : "Offline"}
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chat"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink/60 transition-colors hover:bg-ink/[0.05] hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={1.9} />
          </button>
        )}
      </header>

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto bg-[#faf9f6] px-3 py-3"
      >
        {loading ? (
          <div
            className="space-y-2"
            aria-busy="true"
            aria-live="polite"
            aria-label="Loading messages"
          >
            {[
              "w-[58%]",
              "ml-auto w-[46%]",
              "w-[64%]",
              "ml-auto w-[38%]",
              "w-[52%]",
            ].map((width, index) => (
              <div key={index} className={`flex ${width.startsWith("ml-auto") ? "justify-end" : "justify-start"}`}>
                <div className={`${width} animate-pulse rounded-xl bg-ink/[0.06]`}>
                  <div className="px-3 py-2">
                    <div className="h-3 w-full rounded bg-ink/[0.05]" />
                    <div className="mt-1.5 h-3 w-2/3 rounded bg-ink/[0.04]" />
                  </div>
                </div>
              </div>
            ))}
            <span className="sr-only">Loading messages</span>
          </div>
        ) : loadError ? (
          <div className="flex h-full items-center justify-center px-6 text-center text-[0.8125rem] text-ink/50">
            {loadError}
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
            <UserAvatar
              src={contact.photo}
              className="h-16 w-16"
              fallbackClassName="bg-clay/15 text-clay"
              iconClassName="h-7 w-7"
            />
            <p className="mt-1 text-[0.9375rem] font-semibold text-ink">
              {contact.name}
            </p>
            <p className="max-w-[34ch] text-[0.8125rem] leading-relaxed text-ink/45">
              Say hello. Ask about the pet they posted or anything about their
              rescue.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {messages.map((message) => {
              const mine = message.senderUserId === currentUserId;
              return (
                <div
                  key={message.id}
                  className={`flex ${mine ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`chat-bubble-in max-w-[72%] rounded-xl px-3 py-1.5 ${
                      mine
                        ? "rounded-br-sm bg-[#1F7A4D] text-paper"
                        : "rounded-bl-sm border border-ink/[0.08] bg-white text-ink"
                    }`}
                  >
                    <p
                      className={`whitespace-pre-line text-[0.8125rem] leading-[1.4] ${
                        message.isDeleted ? "italic opacity-70" : ""
                      }`}
                    >
                      {message.isDeleted
                        ? "This message was deleted"
                        : message.body}
                    </p>
                    <p
                      className={`mt-0.5 text-right text-[0.75rem] ${
                        mine ? "text-paper/60" : "text-ink/35"
                      }`}
                    >
                      {message.id.startsWith("pending-")
                        ? "Sending…"
                        : mine
                          ? `${timeLabel(message.sentAt)} · ${
                              message.seen ? "Seen" : "Sent"
                            }`
                          : timeLabel(message.sentAt)}
                    </p>
                  </div>
                </div>
              );
            })}
            {contactTyping && (
              <div className="flex justify-start" aria-live="polite">
                <div className="flex items-center gap-1 rounded-xl rounded-bl-sm border border-ink/[0.08] bg-white px-3 py-2.5 shadow-[0_1px_2px_rgba(20,30,25,0.04)]">
                  {[0, 1, 2].map((index) => (
                    <span
                      key={index}
                      className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink/40"
                      style={{ animationDelay: `${index * 150}ms` }}
                    />
                  ))}
                  <span className="sr-only">Typing</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <form
        onSubmit={submit}
        className="border-t border-ink/[0.07] bg-white px-3 py-3"
      >
        {error && (
          <p className="mb-2 rounded-lg bg-[#B4462F]/10 px-3 py-1.5 text-[0.75rem] text-[#B4462F]">
            {error}
          </p>
        )}
        <div className="flex items-end gap-2">
          <textarea
            value={body}
            onChange={(event) => {
              setBody(event.target.value);
              if (event.target.value.trim()) notifyTyping();
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void submit(event);
              }
            }}
            rows={1}
            placeholder="Message"
            className="max-h-32 min-h-10 flex-1 resize-none rounded-xl border border-ink/[0.1] bg-[#faf9f6] px-3 py-2.5 text-[0.8125rem] leading-snug text-ink outline-none transition-colors placeholder:text-ink/35 focus:border-moss/40"
          />
          <button
            type="submit"
            disabled={!body.trim()}
            aria-label="Send message"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-moss text-paper transition-opacity hover:bg-[#165B37] disabled:opacity-40"
          >
            <Send className="h-4.5 w-4.5" strokeWidth={2} />
          </button>
        </div>
      </form>
    </div>
  );
}
