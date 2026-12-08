"use client";

import { MessageSquare } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { DirectChat } from "@/components/messages/direct-chat";
import { UserAvatar } from "@/components/ui/user-avatar";
import { usePresenceHeartbeat } from "@/hooks/use-presence-heartbeat";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

interface ChatRow {
  id: string;
  contactId: string;
  name: string;
  photo: string | null;
  role?: string | null;
  online: boolean;
  lastMessage: string;
  outgoing: boolean;
  timeLabel: string;
  unreadCount: number;
  reportCodes?: string[];
}

interface ContactRow {
  userId: string;
  fullName: string;
  role: string;
  profilePhotoUrl: string | null;
  reportCodes: string[];
  isOnline?: boolean;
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
    role?: string;
    isOnline?: boolean;
  }[];
  lastMessage: ThreadMessage | null;
  unreadCount: number;
}

type ViewerRole = "community_user" | "rescuer";

interface ChatTab {
  key: "rescuer" | "community_user" | "admin" | "all";
  label: string;
}

const CHAT_TABLES = new Set([
  "messages",
  "conversations",
  "conversation_participants",
]);

function tabsFor(viewerRole: ViewerRole): ChatTab[] {
  return viewerRole === "rescuer"
    ? [
        { key: "community_user", label: "Reporters" },
        { key: "admin", label: "City Vet" },
        { key: "all", label: "All" },
      ]
    : [
        { key: "rescuer", label: "Rescuers" },
        { key: "admin", label: "City Vet" },
        { key: "all", label: "All" },
      ];
}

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
      role: other?.role ?? null,
      online: other?.isOnline ?? false,
      lastMessage: lastMessage
        ? lastMessage.body || "Sent an attachment"
        : "No messages yet",
      outgoing: lastMessage?.senderUserId === userId,
      timeLabel: lastMessage ? chatTime(lastMessage.sentAt) : "",
      unreadCount: conversation.unreadCount,
      reportCodes: [],
    });
  }

  return [...byContact.values()];
}

function mergeContacts(chats: ChatRow[], contacts: ContactRow[]): ChatRow[] {
  const byContact = new Map(chats.map((chat) => [chat.contactId, chat]));

  for (const contact of contacts) {
    const existing = byContact.get(contact.userId);
    if (existing) {
      existing.role = existing.role ?? contact.role;
      existing.online = contact.isOnline ?? existing.online;
      existing.reportCodes = existing.reportCodes?.length
        ? existing.reportCodes
        : contact.reportCodes;
      continue;
    }

    byContact.set(contact.userId, {
      id: `contact:${contact.userId}`,
      contactId: contact.userId,
      name: contact.fullName,
      photo: contact.profilePhotoUrl,
      role: contact.role,
      online: contact.isOnline ?? false,
      lastMessage: "No messages yet",
      outgoing: false,
      timeLabel: "",
      unreadCount: 0,
      reportCodes: contact.reportCodes,
    });
  }

  return [...byContact.values()];
}

/** Two-pane inbox with role tabs: thread list on the left, conversation on the right. */
export function ResidentMessagesConsole({
  currentUserId,
  initialChats,
  viewerRole,
}: {
  currentUserId: string;
  initialChats: ChatRow[];
  viewerRole: ViewerRole;
}) {
  const tabs = tabsFor(viewerRole);
  usePresenceHeartbeat();
  const [chats, setChats] = useState(initialChats);
  const [tab, setTab] = useState<ChatTab["key"]>(tabs[0]!.key);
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
        const [threadsResponse, contactsResponse] = await Promise.all([
          fetch("/api/messages/threads", { cache: "no-store" }),
          fetch("/api/messages/contacts", { cache: "no-store" }),
        ]);
        const [threadsJson, contactsJson] = await Promise.all([
          threadsResponse.json().catch(() => null),
          contactsResponse.json().catch(() => null),
        ]);
        if (cancelled || !threadsResponse.ok || !threadsJson?.ok) return;

        let next = toChats(
          (threadsJson.data?.threads ?? []) as ThreadRow[],
          currentUserId,
        );
        if (contactsResponse.ok && contactsJson?.ok) {
          next = mergeContacts(
            next,
            (contactsJson.data?.contacts ?? []) as ContactRow[],
          );
        }
        setChats(next);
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

    void load();

    // Presence is not broadcast, so refresh the list periodically as people
    // come online or go idle.
    const presenceTimer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 30_000);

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
      window.clearInterval(presenceTimer);
      if (timer.current !== null) {
        window.clearTimeout(timer.current);
        timer.current = null;
      }
      void client.removeChannel(channel);
    };
  }, [currentUserId]);

  const visibleChats =
    tab === "all" ? chats : chats.filter((chat) => chat.role === tab);
  const selected = chats.find((chat) => chat.contactId === selectedId) ?? null;

  function changeTab(next: ChatTab["key"]) {
    setTab(next);
    const first =
      next === "all"
        ? chats[0]
        : chats.find((chat) => chat.role === next);
    setSelectedId(first?.contactId ?? null);
    setMobileThreadOpen(false);
  }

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
              {viewerRole === "rescuer"
                ? "Reporters and the FuRescue team"
                : "Your rescuers and the FuRescue team"}
            </p>
          </div>
        </header>

        <div className="flex gap-1 border-b border-ink/[0.07] px-3 py-2">
          {tabs.map((item) => {
            const active = item.key === tab;
            const count =
              item.key === "all"
                ? chats.length
                : chats.filter((chat) => chat.role === item.key).length;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => changeTab(item.key)}
                aria-pressed={active}
                className={`inline-flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[0.75rem] font-medium transition-colors ${
                  active
                    ? "bg-clay/10 text-clay"
                    : "text-ink/50 hover:bg-ink/[0.03] hover:text-ink/70"
                }`}
              >
                <span className="truncate">{item.label}</span>
                {count > 0 && (
                  <span
                    className={`shrink-0 text-[0.6875rem] tabular-nums ${
                      active ? "text-clay/70" : "text-ink/35"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {visibleChats.length === 0 ? (
          <p className="px-4 py-6 text-[0.8125rem] leading-relaxed text-ink/45">
            {tab === "all"
              ? "No conversations yet. Chats with the FuRescue team and the people linked to your reports will show up here."
              : viewerRole === "rescuer"
                ? "No reporters yet. Reporters from reports assigned to you will appear here."
                : "No rescuers yet. Rescuers assigned to your reports will appear here."}
          </p>
        ) : (
          <ul className="min-h-0 flex-1 divide-y divide-ink/[0.06] overflow-y-auto">
            {visibleChats.map((chat) => {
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
                    <div className="relative shrink-0">
                      <UserAvatar
                        src={chat.photo}
                        className="h-10 w-10"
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
                      <p
                        className={`mt-0.5 text-[0.6875rem] ${
                          chat.online ? "text-[#1F7A4D]" : "text-ink/40"
                        }`}
                      >
                        {chat.online ? "Active now" : "Offline"}
                      </p>
                      <p className="mt-0.5 truncate text-[0.75rem] text-ink/50">
                        {chat.outgoing && (
                          <span className="text-ink/40">You: </span>
                        )}
                        {chat.lastMessage}
                      </p>
                      {chat.reportCodes && chat.reportCodes.length > 0 && (
                        <p className="mt-0.5 truncate font-mono text-[0.6875rem] text-ink/35">
                          {chat.reportCodes.join(", ")}
                        </p>
                      )}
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
              online: selected.online,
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
