"use client";

import {
  ArrowUpRight,
  ChevronDown,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  ShieldCheck,
  Settings as SettingsIcon,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { AdminNotificationBell } from "@/components/admin/admin-notification-bell";
import { LogoMark, Wordmark } from "@/components/brand";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { UserAvatar } from "@/components/ui/user-avatar";

interface RescuerNavbarProps {
  onOpenMobile: () => void;
  user: { fullName: string; email: string; profilePhotoUrl?: string | null };
  unreadNotifications: number;
}

export function RescuerNavbar({
  onOpenMobile,
  user,
  unreadNotifications,
}: RescuerNavbarProps) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    function handlePointerDown(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  async function signOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/");
      router.refresh();
    }
  }

  return (
    <header className="sticky top-0 z-50 border-b border-ink/10 bg-white/85 backdrop-blur-md">
      <div className="relative overflow-hidden border-b border-ink/[0.06] bg-gradient-to-r from-[#eef7f0] via-[#fbfefb] to-white">
        <div className="pointer-events-none absolute inset-y-0 left-0 w-40 bg-[radial-gradient(120%_140%_at_0%_50%,rgba(31,122,77,0.16),transparent_70%)]" />
        <div className="relative flex h-9 items-center gap-2 px-3 sm:gap-2.5 sm:px-4">
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-moss/40" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-moss" />
          </span>
          <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-moss/10 text-moss">
            <MapPin className="h-3 w-3" strokeWidth={1.9} />
          </span>
          <span className="shrink-0 text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-moss">
            Rescuer space
          </span>
          <span
            aria-hidden="true"
            className="hidden h-3 w-px shrink-0 bg-ink/10 sm:block"
          />
          <p className="min-w-0 flex-1 truncate text-[0.75rem] text-ink/50">
            Your assignments, verified report queue, and resident conversations.
          </p>
          <Link
            href="/rescuer/queue"
            className="group/cta inline-flex shrink-0 items-center gap-1.5 rounded-full border border-moss/30 bg-white/70 px-2.5 py-1 text-[0.75rem] font-medium text-moss transition-colors hover:border-moss/60 hover:bg-white"
          >
            View assignments
            <ArrowUpRight
              className="h-3 w-3 transition-transform duration-200 group-hover/cta:-translate-y-0.5 group-hover/cta:translate-x-0.5"
              strokeWidth={2}
            />
          </Link>
        </div>
      </div>

      <div className="flex h-16 min-w-0 items-center gap-2 px-3 sm:gap-3 sm:px-4">
        <button
          type="button"
          onClick={onOpenMobile}
          aria-label="Open navigation"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-ink/60 transition-colors hover:bg-ink/5 hover:text-ink lg:hidden"
        >
          <Menu className="h-5 w-5" strokeWidth={1.7} />
        </button>

        <Link
          href="/rescuer"
          aria-label="FuRescue rescuer"
          className="flex shrink-0 items-center gap-2 lg:hidden"
        >
          <LogoMark className="h-7 w-7" />
          <Wordmark />
        </Link>

        <div className="ml-auto flex items-center gap-1">
          <AdminNotificationBell
            initialUnread={unreadNotifications}
            listEndpoint="/api/notifications"
            unreadEndpoint="/api/notifications/unread-count"
            markAllReadEndpoint="/api/notifications/mark-all-read"
            allHref="/rescuer"
            hrefFor={(notification) => {
              switch (notification.referenceType) {
                case "conversation":
                  return "/rescuer/messages";
                case "report":
                  return "/rescuer/queue";
                case "rescue":
                  return "/rescuer";
                default:
                  return "/rescuer";
              }
            }}
          />

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className={`flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2 transition-colors sm:pr-3 ${
                menuOpen ? "bg-ink/[0.06]" : "hover:bg-ink/[0.04]"
              }`}
            >
              <UserAvatar
                src={user.profilePhotoUrl}
                className="h-9 w-9"
                fallbackClassName="bg-moss/15 text-moss"
                iconClassName="h-4 w-4"
              />
              <span className="hidden min-w-0 text-left lg:block">
                <span className="block max-w-[180px] truncate text-[0.8125rem] font-medium leading-tight text-ink">
                  {user.fullName}
                </span>
                <span className="block text-[0.75rem] leading-tight text-ink/45">
                  Rescuer
                </span>
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 text-ink/35 transition-transform duration-200 ${
                  menuOpen ? "rotate-180" : ""
                }`}
                strokeWidth={1.9}
              />
            </button>

            {menuOpen && (
              <div
                role="menu"
                aria-label="Account menu"
                className="absolute right-0 top-[calc(100%+8px)] w-[min(268px,calc(100vw-1rem))] origin-top-right overflow-hidden rounded-xl border border-ink/10 bg-white shadow-[0_12px_32px_-8px_rgba(20,30,25,0.22),0_2px_8px_-2px_rgba(20,30,25,0.08)]"
              >
                <div className="border-b border-ink/[0.07] px-4 py-3.5">
                  <p className="truncate text-[0.8125rem] font-semibold leading-tight text-ink">
                    {user.fullName}
                  </p>
                  <p className="mt-0.5 truncate text-[0.75rem] leading-tight text-ink/50">
                    {user.email}
                  </p>
                  <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-moss/[0.08] px-2 py-0.5 text-[0.75rem] font-medium text-moss">
                    <ShieldCheck className="h-3 w-3" strokeWidth={2} />
                    Rescuer account
                  </span>
                </div>

                <div className="p-1.5">
                  <Link
                    href="/rescuer/profile"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[0.8125rem] text-ink/70 transition-colors hover:bg-ink/[0.04] hover:text-ink"
                  >
                    <UserRound className="h-4 w-4 text-ink/40" strokeWidth={1.8} />
                    Profile
                  </Link>
                  <Link
                    href="/rescuer/messages"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[0.8125rem] text-ink/70 transition-colors hover:bg-ink/[0.04] hover:text-ink"
                  >
                    <MessageSquare className="h-4 w-4 text-ink/40" strokeWidth={1.8} />
                    Chat
                  </Link>
                  <Link
                    href="/rescuer/settings"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[0.8125rem] text-ink/70 transition-colors hover:bg-ink/[0.04] hover:text-ink"
                  >
                    <SettingsIcon className="h-4 w-4 text-ink/40" strokeWidth={1.8} />
                    Settings
                  </Link>
                </div>

                <div className="border-t border-ink/[0.07] p-1.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setConfirmOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[0.8125rem] text-[#a04a35] transition-colors hover:bg-[#a04a35]/[0.07]"
                  >
                    <LogOut className="h-4 w-4" strokeWidth={1.8} />
                    Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Sign out of FuRescue?"
        description="You'll need to sign in again to see your rescue assignments."
        confirmLabel={signingOut ? "Signing out…" : "Sign out"}
        confirmDisabled={signingOut}
        onConfirm={signOut}
      />
    </header>
  );
}
