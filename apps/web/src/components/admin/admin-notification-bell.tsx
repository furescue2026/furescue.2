"use client";

import { Bell, CheckCheck, Loader2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import type { MessagingNotificationRow } from "@furescue/core";

const CLOSE_DELAY_MS = 160;

const DAY = new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric" });

function relativeTime(value: string): string {
  const date = new Date(value);
  const diff = Date.now() - date.getTime();
  const minutes = Math.round(diff / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return DAY.format(date);
}

function notificationHref(notification: MessagingNotificationRow): string {
  switch (notification.referenceType) {
    case "conversation":
      return `/admin/messaging?conversation=${notification.referenceId}`;
    case "adoption_request":
      return "/admin/adoptions";
    case "report":
      return "/admin/reports";
    case "rescue":
      return "/admin/rescues";
    case "animal":
      return "/admin/animals";
    case "user":
      return "/admin/users";
    default:
      return "/admin/notifications";
  }
}

interface AdminNotificationBellProps {
  initialUnread: number;
  /** Endpoints and links default to the admin console. */
  listEndpoint?: string;
  unreadEndpoint?: string;
  markAllReadEndpoint?: string;
  hrefFor?: (notification: MessagingNotificationRow) => string;
  allHref?: string;
}

/**
 * Bell with a hover/focus dropdown of the latest notifications. Each row is a
 * short phrase (title + context) and links to the page it belongs to.
 */
export function AdminNotificationBell({
  initialUnread,
  listEndpoint = "/api/admin/notifications",
  unreadEndpoint = "/api/admin/notifications/unread-count",
  markAllReadEndpoint = "/api/admin/notifications/mark-all-read",
  hrefFor = notificationHref,
  allHref = "/admin/notifications",
}: AdminNotificationBellProps) {
  const [unread, setUnread] = useState(initialUnread);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<MessagingNotificationRow[]>([]);
  const [reloadKey, setReloadKey] = useState(0);
  const [markingAll, setMarkingAll] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | null>(null);

  useEffect(() => {
    setUnread(initialUnread);
  }, [initialUnread]);

  const refreshUnread = useCallback(async () => {
    try {
      const response = await fetch(unreadEndpoint, {
        cache: "no-store",
      });
      if (!response.ok) return;
      const payload = (await response.json()) as { data?: { unread?: number } };
      if (typeof payload.data?.unread === "number") setUnread(payload.data.unread);
    } catch {
      // Realtime is an enhancement; the server-rendered value remains.
    }
  }, [unreadEndpoint]);

  // Keep the badge live and reload an open panel when new data arrives.
  useEffect(() => {
    function handleRealtime() {
      void refreshUnread();
      setReloadKey((key) => key + 1);
    }

    window.addEventListener("admin:realtime", handleRealtime);
    return () => window.removeEventListener("admin:realtime", handleRealtime);
  }, [refreshUnread]);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    setLoading(true);
    fetch(`${listEndpoint}?pageSize=6`, { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: { data?: { items?: MessagingNotificationRow[] } } | null) => {
        if (!cancelled && payload?.data?.items) setItems(payload.data.items);
      })
      .catch(() => {
        // Keep whatever is already shown.
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, reloadKey, listEndpoint]);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  async function markAllRead() {
    if (unread === 0 || markingAll) return;
    const previousUnread = unread;
    const previousItems = items;
    setUnread(0);
    setItems((current) => current.map((item) => ({ ...item, isRead: true })));
    setMarkingAll(true);

    try {
      const response = await fetch(markAllReadEndpoint, { method: "POST" });
      if (!response.ok) throw new Error();
    } catch {
      setUnread(previousUnread);
      setItems(previousItems);
    } finally {
      setMarkingAll(false);
    }
  }

  const cancelClose = () => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  };

  const scheduleClose = () => {
    cancelClose();
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = null;
      setOpen(false);
    }, CLOSE_DELAY_MS);
  };

  return (
    <div
      ref={wrapperRef}
      className="relative"
      onMouseEnter={() => {
        cancelClose();
        setOpen(true);
      }}
      onMouseLeave={scheduleClose}
    >
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        onFocus={() => setOpen(true)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        className={`relative grid h-9 w-9 place-items-center rounded-lg transition-colors hover:bg-ink/5 hover:text-ink ${
          open ? "bg-ink/5 text-ink" : "text-ink/55"
        }`}
      >
        <Bell className="h-5 w-5" strokeWidth={1.8} />
        {unread > 0 && (
          <span className="absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#d64545] px-1 text-[0.75rem] font-semibold leading-none text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-[calc(100%+8px)] z-[70] w-[min(360px,calc(100vw-1rem))] origin-top-right overflow-hidden rounded-xl border border-ink/10 bg-white shadow-[0_12px_32px_-8px_rgba(20,30,25,0.22),0_2px_8px_-2px_rgba(20,30,25,0.08)]">
          <div className="flex items-center justify-between gap-2 border-b border-ink/[0.07] px-3.5 py-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <p className="truncate text-[0.8125rem] font-semibold leading-tight text-ink">
                Notifications
              </p>
              {unread > 0 ? (
                <span className="shrink-0 rounded-full bg-[#d64545]/10 px-2 py-0.5 text-[0.75rem] font-medium text-[#a83a3a]">
                  {unread} new
                </span>
              ) : (
                <span className="shrink-0 text-[0.75rem] text-ink/40">All read</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => void markAllRead()}
              disabled={unread === 0 || markingAll}
              className="flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-[0.75rem] font-medium text-clay transition-colors hover:bg-clay/[0.08] disabled:cursor-not-allowed disabled:text-ink/30 disabled:hover:bg-transparent"
            >
              <CheckCheck className="h-3.5 w-3.5" strokeWidth={2} />
              Mark all read
            </button>
          </div>

          <div className="max-h-[min(380px,60vh)] overflow-y-auto">
            {loading && items.length === 0 ? (
              <div className="flex items-center justify-center gap-2 px-3 py-8 text-[0.75rem] text-ink/45">
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.8} />
                Loading notifications
              </div>
            ) : items.length === 0 ? (
              <p className="px-3.5 py-8 text-center text-[0.75rem] text-ink/45">
                You&apos;re all caught up.
              </p>
            ) : (
              items.map((notification) => (
                <Link
                  key={notification.id}
                  href={hrefFor(notification)}
                  onClick={() => setOpen(false)}
                  className={`flex gap-2.5 px-3.5 py-2.5 transition-colors hover:bg-ink/[0.035] ${
                    notification.isRead ? "" : "bg-clay/[0.045]"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                      notification.isRead ? "bg-transparent" : "bg-clay"
                    }`}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[0.78rem] font-medium leading-snug text-ink line-clamp-2">
                      {notification.title}
                    </span>
                    {notification.body && (
                      <span className="mt-0.5 block text-[0.75rem] leading-snug text-ink/55 line-clamp-2">
                        {notification.body}
                      </span>
                    )}
                    <span className="mt-1 block text-[0.75rem] font-medium uppercase tracking-[0.08em] text-ink/35">
                      {relativeTime(notification.sentAt)}
                    </span>
                  </span>
                </Link>
              ))
            )}
          </div>

          <Link
            href={allHref}
            onClick={() => setOpen(false)}
            className="block border-t border-ink/[0.07] px-3.5 py-2.5 text-center text-[0.75rem] font-medium text-clay transition-colors hover:bg-clay/[0.06]"
          >
            View all notifications
          </Link>
        </div>
      )}
    </div>
  );
}
