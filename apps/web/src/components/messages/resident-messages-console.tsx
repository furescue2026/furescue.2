"use client";

import { ArrowLeft, MessageSquare } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { DirectChat } from "@/components/messages/direct-chat";
import { UserAvatar } from "@/components/ui/user-avatar";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

interface ChatRow {
  id: string;
  contactId: string;
  name: string;
  photo: string | null;
  lastMessage: string;
  outgoing: boolean;
  timeLabel: string;
  unreadCount: number;
}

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

function toChats(threads: ThreadRow[], userId: string): ChatRow[] {
  const byContact = new Map<string, ChatRow>();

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
      lastMessage: lastMessage
        ? lastMessage.body || "Sent an attachment"
        : "No messages yet",
      outgoing: lastMessage?.senderUserId === userId,
      timeLabel: lastMessage ? chatTime(lastMessage.sentAt) : "",
      unreadCount: conversation.unreadCount,
    });
  }

  return [...byContact.values()];
}

/** Two-pane resident inbox: thread list on the left, conversation on the right. */
export function ResidentMessagesConsole({
  currentUserId,
  initialChats,
}: {
  currentUserId: string;
  initialChats: ChatRow[];
}) {
  const [chats, setChats] = useState(initialChats);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialChats[0]?.contactId ?? null,
  );
  // On mobile only one pane shows at a time: the list first, then the thread.
  const [mobileThreadOpen, setMobileThreadOpen] = useState(false);
  const timer = useRef<number | null>(null);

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
          toChats((json.data?.threads ?? []) as ThreadRow[], currentUserId),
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
      if (timer.current !== null) {
        window.clearTimeout(timer.current);
        timer.current = null;
      }
      void client.removeChannel(channel);
    };
  }, [currentUserId]);

  const selected = chats.find((chat) => chat.contactId === selectedId) ?? null;

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden rounded-2xl border border-ink/[0.07] bg-white lg:grid-cols-[320px_1fr]">
      <div
        className={`${
          mobileThreadOpen ? "hidden lg:flex" : "flex"
        } min-h-0 flex-col border-b border-ink/[0.07] lg:border-b-0 lg:border-r`}
      >
        <header className="flex items-center gap-2.5 border-b border-ink/[0.07] px-4 py-3.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-clay/15 text-clay">
            <MessageSquare className="h-4.5 w-4.5" strokeWidth={1.9} />
          </span>
          <div className="min-w-0">
            <h1 className="text-[0.9375rem] font-semibold leading-tight text-ink">
              Chats
            </h1>
            <p className="mt-0.5 truncate text-[0.75rem] text-ink/45">
              FuRescue team and members
            </p>
          </div>
        </header>

        {chats.length === 0 ? (
          <p className="px-4 py-6 text-[0.8125rem] leading-relaxed text-ink/45">
            No conversations yet. Chats with FuRescue and other members will
            show up here.
          </p>
        ) : (
          <ul className="min-h-0 flex-1 divide-y divide-ink/[0.06] overflow-y-auto">
            {chats.map((chat) => {
              const active = chat.contactId === selectedId;
              return (
                <li key={chat.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(chat.contactId);
                      setMobileThreadOpen(true);
                    }}
                    aria-current={active ? "true" : undefined}
                    className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors ${
                      active ? "bg-clay/[0.07]" : "hover:bg-ink/[0.02]"
                    }`}
                  >
                    <UserAvatar
                      src={chat.photo}
                      className="h-10 w-10"
                      fallbackClassName="bg-clay/15 text-clay"
                      iconClassName="h-4 w-4"
                    />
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
                        {chat.outgoing && (
                          <span className="text-ink/40">You: </span>
                        )}
                        {chat.lastMessage}
                      </p>
                    </div>
                    {chat.unreadCount > 0 && (
                      <span className="mt-1 grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-clay px-1.5 text-[0.75rem] font-semibold text-paper">
                        {chat.unreadCount}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div
        className={`${
          mobileThreadOpen ? "flex" : "hidden lg:flex"
        } min-h-0 flex-col`}
      >
        {selected ? (
          <DirectChat
            key={selected.contactId}
            currentUserId={currentUserId}
            contact={{
              id: selected.contactId,
              name: selected.name,
              photo: selected.photo,
            }}
            embedded
            onBack={() => setMobileThreadOpen(false)}
            className="flex min-h-[420px] flex-1 flex-col overflow-hidden"
          />
        ) : (
          <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-2 px-6 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-ink/[0.05] text-ink/35">
              <MessageSquare className="h-6 w-6" strokeWidth={1.7} />
            </span>
            <p className="text-[0.9375rem] font-semibold text-ink">
              Select a conversation
            </p>
            <p className="max-w-[32ch] text-[0.8125rem] leading-relaxed text-ink/45">
              Pick a chat on the left to read and reply without leaving this
              page.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
