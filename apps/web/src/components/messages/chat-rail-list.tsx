"use client";

import { useEffect, useRef, useState } from "react";

import { MessageButton } from "@/components/messages/chat-dock";
import { UserAvatar } from "@/components/ui/user-avatar";
import type { RightRailChat } from "@/components/resident-right-rail";
import { usePresenceHeartbeat } from "@/hooks/use-presence-heartbeat";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

interface ThreadMessage {
  body: string;
  senderUserId: string;
  sentAt: string;
}

interface ThreadRow {
  id: string;
  participants: {
    userId: string;
    fullName: string;
    profilePhotoUrl: string | null;
    isOnline?: boolean;
  }[];
  lastMessage: ThreadMessage | null;
  unreadCount: number;
}

const CHAT_TABLES = new Set([
  "messages",
  "conversations",
  "conversation_participants",
]);

function chatTime(iso: string) {
  const date = new Date(iso);
  const sameDay = date.toDateString() === new Date().toDateString();
  return new Intl.DateTimeFormat("en-PH", {
    ...(sameDay
      ? { hour: "numeric", minute: "2-digit" }
      : { month: "short", day: "numeric" }),
    timeZone: "Asia/Manila",
  }).format(date);
}

function toRailChats(threads: ThreadRow[], userId: string): RightRailChat[] {
  const byContact = new Map<string, RightRailChat>();

  for (const conversation of threads) {
    const other = conversation.participants.find(
      (participant) => participant.userId !== userId,
    );
    const contactId = other?.userId ?? conversation.id;
    const existing = byContact.get(contactId);
    if (existing) {
      existing.unreadCount += conversation.unreadCount;
      continue;
    }

    const lastMessage = conversation.lastMessage;
    byContact.set(contactId, {
      id: conversation.id,
      contactId,
      name: other?.fullName ?? "FuRescue team",
      photo: other?.profilePhotoUrl ?? null,
      online: other?.isOnline ?? false,
      lastMessage: lastMessage
        ? lastMessage.body || "Sent an attachment"
        : "No messages yet",
      outgoing: lastMessage?.senderUserId === userId,
      timeLabel: lastMessage ? chatTime(lastMessage.sentAt) : "",
      unreadCount: conversation.unreadCount,
    });
  }

  return [...byContact.values()].slice(0, 4);
}

/**
 * Live chat rail for the feed. Refetches just the thread list when a message
 * changes, instead of refreshing the whole server-rendered page.
 */
export function ChatRailList({
  currentUserId,
  initialChats,
}: {
  currentUserId: string;
  initialChats: RightRailChat[];
}) {
  const [chats, setChats] = useState(initialChats);
  const timer = useRef<number | null>(null);
  usePresenceHeartbeat();

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const response = await fetch("/api/messages/threads", {
          cache: "no-store",
        });
        const json = await response.json().catch(() => null);
        if (cancelled || !response.ok || !json?.ok) return;
        setChats(
          toRailChats(
            (json.data?.threads ?? []) as ThreadRow[],
            currentUserId,
          ),
        );
      } catch {
        // Keep the last known list on a transient failure.
      }
    }

    const schedule = () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        timer.current = null;
        void load();
      }, 250);
    };

    let client: ReturnType<typeof createSupabaseBrowserClient>;
    try {
      client = createSupabaseBrowserClient();
    } catch {
      return;
    }

    const presenceTimer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 30_000);

    const channel = client
      .channel("admin-realtime")
      .on("broadcast", { event: "change" }, (message) => {
        const table = (message.payload as { table?: string } | undefined)?.table;
        if (table && !CHAT_TABLES.has(table)) return;
        schedule();
      })
      .subscribe();

    return () => {
      cancelled = true;
      window.clearInterval(presenceTimer);
      if (timer.current !== null) {
        window.clearTimeout(timer.current);
        timer.current = null;
      }
      void client.removeChannel(channel);
    };
  }, [currentUserId]);

  if (chats.length === 0) {
    return (
      <p className="mt-3 text-[0.75rem] leading-relaxed text-ink/45">
        No conversations yet. Chats with FuRescue and other members will show up
        here.
      </p>
    );
  }

  return (
    <ul className="mt-3 divide-y divide-ink/[0.06]">
      {chats.map((chat) => (
        <li key={chat.id} className="first:pt-0 last:pb-0">
          <MessageButton
            contact={{
              id: chat.contactId,
              name: chat.name,
              photo: chat.photo,
              online: chat.online,
            }}
            className="flex w-full items-start gap-2.5 rounded-xl py-2.5 text-left transition-colors hover:bg-ink/[0.02]"
          >
            <div className="relative shrink-0">
              <UserAvatar
                src={chat.photo}
                className="h-9 w-9"
                fallbackClassName="bg-clay/15 text-clay"
                iconClassName="h-4 w-4"
              />
              <span
                aria-hidden="true"
                className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white ${
                  chat.online ? "bg-[#3fb87a]" : "bg-ink/25"
                }`}
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="truncate text-[0.8125rem] font-medium text-ink">
                  {chat.name}
                </p>
                {chat.timeLabel && (
                  <span className="shrink-0 text-[0.75rem] text-ink/40">
                    {chat.timeLabel}
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-[0.75rem] text-ink/50">
                {chat.outgoing && <span className="text-ink/40">You: </span>}
                {chat.lastMessage}
              </p>
            </div>
            {chat.unreadCount > 0 && (
              <span className="mt-1 grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-clay px-1.5 text-[0.75rem] font-semibold text-paper">
                {chat.unreadCount}
              </span>
            )}
          </MessageButton>
        </li>
      ))}
    </ul>
  );
}
