"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { DirectChat } from "@/components/messages/direct-chat";

export interface ChatContact {
  id: string;
  name: string;
  photo: string | null;
  online?: boolean;
}

interface ChatDockContextValue {
  openChat: (contact: ChatContact) => void;
}

const ChatDockContext = createContext<ChatDockContextValue | null>(null);

/**
 * Holds one docked chat window for the page so any Message button can open the
 * same floating conversation without leaving the feed.
 */
export function ChatDockProvider({
  currentUserId,
  children,
  dockClassName,
}: {
  currentUserId: string;
  children: ReactNode;
  /** Position overrides for shells that do not have the resident right rail. */
  dockClassName?: string;
}) {
  const [contact, setContact] = useState<ChatContact | null>(null);
  const [closing, setClosing] = useState(false);
  const closeTimer = useRef<number | null>(null);
  const openChat = useCallback((next: ChatContact) => {
    if (closeTimer.current) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
    setClosing(false);
    setContact(next);
  }, []);

  const closeChat = useCallback(() => {
    setClosing(true);
    closeTimer.current = window.setTimeout(() => {
      setContact(null);
      setClosing(false);
      closeTimer.current = null;
    }, 160);
  }, []);

  useEffect(
    () => () => {
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
    },
    [],
  );

  return (
    <ChatDockContext.Provider value={{ openChat }}>
      {children}

      {contact && (
        <div
          className={`fixed bottom-4 z-[60] w-[calc(100vw-2rem)] max-w-[360px] ${
            dockClassName ?? "right-4 xl:right-[312px]"
          } ${closing ? "chat-dock-out" : "chat-dock-in"}`}
        >
          <DirectChat
            key={contact.id}
            currentUserId={currentUserId}
            contact={contact}
            onClose={closeChat}
            className="flex h-[min(500px,calc(100dvh-6rem))] flex-col overflow-hidden rounded-2xl border border-ink/[0.08] bg-white shadow-[0_18px_50px_-12px_rgba(11,46,28,0.35)]"
          />
        </div>
      )}
    </ChatDockContext.Provider>
  );
}

/** Opens the floating chat dock instead of navigating to a page. */
export function MessageButton({
  contact,
  className,
  children,
}: {
  contact: ChatContact;
  className?: string;
  children: ReactNode;
}) {
  const context = useContext(ChatDockContext);

  return (
    <button
      type="button"
      onClick={() => context?.openChat(contact)}
      className={className}
    >
      {children}
    </button>
  );
}
