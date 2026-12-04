"use client";

import {
  ChevronDown,
  ChevronRight,
  GraduationCap,
  Heart,
  Home,
  LogOut,
  MapPin,
  MessageSquare,
  MessagesSquare,
  PawPrint,
  ShieldCheck,
  Siren,
  UserRound,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { AdminNotificationBell } from "@/components/admin/admin-notification-bell";
import { LogoMark, Wordmark } from "@/components/brand";
import {
  RESIDENT_BADGE_CAP,
  useResidentNavCounts,
} from "@/components/resident/use-resident-nav-counts";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { UserAvatar } from "@/components/ui/user-avatar";

const NAV_LINKS = [
  { href: "/feed", label: "Your feed", icon: Home },
  { href: "/messages", label: "Chat", icon: MessageSquare },
  { href: "/learn", label: "Learning", icon: GraduationCap },
  { href: "/report", label: "Report an animal", icon: Siren },
  { href: "/adopt", label: "Adopt an animal", icon: Heart },
  { href: "/profile", label: "Profile", icon: UserRound },
];

const SECONDARY_LINKS = [
  { href: "/reports", label: "My reports", icon: MapPin },
  { href: "/applications", label: "My applications", icon: PawPrint },
];

interface ResidentNavbarProps {
  user: {
    fullName: string;
    firstName: string;
    email: string;
    role: string;
    profilePhotoUrl?: string | null;
  };
  unreadNotifications: number;
}

function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="ml-auto grid h-4 min-w-4 place-items-center rounded-full bg-[#d64545] px-1 text-[0.75rem] font-semibold leading-none tabular-nums text-white">
      {count > RESIDENT_BADGE_CAP ? `${RESIDENT_BADGE_CAP}+` : count}
    </span>
  );
}

export function ResidentNavbar({ user, unreadNotifications }: ResidentNavbarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const counts = useResidentNavCounts();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{
    top: number;
    right: number;
  } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuPanelRef = useRef<HTMLDivElement>(null);

  const roleLabel =
    user.role === "rescuer" ? "Rescuer account" : "Resident access";

  useEffect(() => {
    if (!menuOpen) return;

    function handlePointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (menuRef.current?.contains(target)) return;
      if (menuPanelRef.current?.contains(target)) return;
      setMenuOpen(false);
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

  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMobileOpen(false);
    }

    // Freeze the page behind the drawer (including iOS, where overflow alone
    // still lets the document pan).
    const scrollY = window.scrollY;
    const { body, documentElement } = document;
    const previous = {
      overflow: body.style.overflow,
      position: body.style.position,
      top: body.style.top,
      width: body.style.width,
      htmlOverflow: documentElement.style.overflow,
    };
    body.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.width = "100%";
    documentElement.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      body.style.overflow = previous.overflow;
      body.style.position = previous.position;
      body.style.top = previous.top;
      body.style.width = previous.width;
      documentElement.style.overflow = previous.htmlOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      window.scrollTo(0, scrollY);
    };
  }, [mobileOpen]);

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
      <div className="relative overflow-hidden border-b border-ink/[0.06] bg-gradient-to-r from-[#fbf3e6] via-[#fdfbf7] to-white">
        <div className="pointer-events-none absolute inset-y-0 left-0 w-40 bg-[radial-gradient(120%_140%_at_0%_50%,rgba(201,154,78,0.16),transparent_70%)]" />
        <div className="relative flex h-9 items-center gap-2 px-3 sm:gap-2.5 sm:px-4">
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-clay/40" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-clay" />
          </span>
          <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-clay/10 text-clay">
            <MessagesSquare className="h-3 w-3" strokeWidth={1.9} />
          </span>
          <span className="shrink-0 text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-[#8a6420]">
            Resident space
          </span>
          <span aria-hidden="true" className="hidden h-3 w-px shrink-0 bg-ink/10 sm:block" />
          <p className="min-w-0 flex-1 truncate text-[0.75rem] text-ink/50">
            Your reports, adoption applications, and the latest animals from the community.
          </p>
        </div>
      </div>

      <div className="flex h-16 min-w-0 items-center gap-2 px-3 sm:gap-3 sm:px-4">
        <Link href="/feed" aria-label="FuRescue" className="flex shrink-0 items-center gap-2">
          <LogoMark className="h-7 w-7" />
          <Wordmark />
        </Link>

        <div className="ml-auto flex items-center gap-1">
          <div className="hidden lg:block">
            <AdminNotificationBell
              initialUnread={unreadNotifications}
              listEndpoint="/api/notifications"
              unreadEndpoint="/api/notifications/unread-count"
              markAllReadEndpoint="/api/notifications/mark-all-read"
              hrefFor={() => "/feed"}
              allHref="/feed"
            />
          </div>

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => {
                if (!menuOpen && menuRef.current) {
                  const rect = menuRef.current.getBoundingClientRect();
                  setMenuPosition({
                    top: rect.bottom + 8,
                    right: Math.max(8, window.innerWidth - rect.right),
                  });
                }
                setMenuOpen((open) => !open);
              }}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className={`flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2 transition-colors sm:pr-3 ${
                menuOpen ? "bg-ink/[0.06]" : "hover:bg-ink/[0.04]"
              }`}
            >
              <UserAvatar
                src={user.profilePhotoUrl}
                className="h-9 w-9"
                fallbackClassName="bg-clay/15 text-clay"
                iconClassName="h-4 w-4"
              />
              <span className="hidden min-w-0 text-left lg:block">
                <span className="block max-w-[180px] truncate text-[0.8125rem] font-medium leading-tight text-ink">
                  {user.fullName}
                </span>
                <span className="block text-[0.75rem] leading-tight text-ink/45">
                  {user.role === "rescuer" ? "Rescuer" : "Resident"}
                </span>
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 text-ink/35 transition-transform duration-200 ${
                  menuOpen ? "rotate-180" : ""
                }`}
                strokeWidth={1.9}
              />
            </button>

            {menuOpen && menuPosition && typeof document !== "undefined" &&
              createPortal(
                <div
                  ref={menuPanelRef}
                  role="menu"
                  aria-label="Account menu"
                  style={{
                    top: menuPosition.top,
                    right: menuPosition.right,
                  }}
                  className="fixed z-[85] w-[min(268px,calc(100vw-1rem))] origin-top-right overflow-hidden rounded-xl border border-ink/10 bg-white shadow-[0_12px_32px_-8px_rgba(20,30,25,0.22),0_2px_8px_-2px_rgba(20,30,25,0.08)]"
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
                    {roleLabel}
                  </span>
                </div>

                <div className="p-1.5">
                  <Link
                    href="/feed"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[0.8125rem] text-ink/70 transition-colors hover:bg-ink/[0.04] hover:text-ink"
                  >
                    <Home className="h-4 w-4 text-ink/40" strokeWidth={1.8} />
                    Your feed
                  </Link>
                  <Link
                    href="/messages"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[0.8125rem] text-ink/70 transition-colors hover:bg-ink/[0.04] hover:text-ink"
                  >
                    <MessagesSquare className="h-4 w-4 text-ink/40" strokeWidth={1.8} />
                    <span className="flex-1">Chat</span>
                    <CountBadge count={counts["/messages"] ?? 0} />
                  </Link>
                  <Link
                    href="/learn"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[0.8125rem] text-ink/70 transition-colors hover:bg-ink/[0.04] hover:text-ink"
                  >
                    <GraduationCap className="h-4 w-4 text-ink/40" strokeWidth={1.8} />
                    Learning
                  </Link>
                  <Link
                    href="/report"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[0.8125rem] text-ink/70 transition-colors hover:bg-ink/[0.04] hover:text-ink"
                  >
                    <Siren className="h-4 w-4 text-ink/40" strokeWidth={1.8} />
                    Report an animal
                  </Link>
                  <Link
                    href="/adopt"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[0.8125rem] text-ink/70 transition-colors hover:bg-ink/[0.04] hover:text-ink"
                  >
                    <Heart className="h-4 w-4 text-ink/40" strokeWidth={1.8} />
                    Adopt an animal
                  </Link>
                  <Link
                    href="/profile"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[0.8125rem] text-ink/70 transition-colors hover:bg-ink/[0.04] hover:text-ink"
                  >
                    <UserRound className="h-4 w-4 text-ink/40" strokeWidth={1.8} />
                    Profile
                  </Link>
                  <Link
                    href="/reports"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[0.8125rem] text-ink/70 transition-colors hover:bg-ink/[0.04] hover:text-ink"
                  >
                    <MapPin className="h-4 w-4 text-ink/40" strokeWidth={1.8} />
                    <span className="flex-1">My reports</span>
                    <CountBadge count={counts["/reports"] ?? 0} />
                  </Link>
                  <Link
                    href="/applications"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[0.8125rem] text-ink/70 transition-colors hover:bg-ink/[0.04] hover:text-ink"
                  >
                    <PawPrint className="h-4 w-4 text-ink/40" strokeWidth={1.8} />
                    <span className="flex-1">My applications</span>
                    <CountBadge count={counts["/applications"] ?? 0} />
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
                </div>,
                document.body,
              )}
          </div>
        </div>
      </div>

      {mobileOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <>
          <div
            aria-hidden="true"
            onClick={() => setMobileOpen(false)}
            className="dialog-overlay fixed inset-0 z-50 bg-ink/35 backdrop-blur-[2px] lg:hidden"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Resident navigation"
            className="dialog-panel fixed inset-x-3 top-[104px] z-[60] flex max-h-[calc(100dvh-120px)] flex-col overflow-hidden rounded-3xl border border-white/70 bg-white/95 shadow-[0_32px_80px_-24px_rgba(11,46,28,0.45),0_2px_8px_-2px_rgba(11,46,28,0.12)] backdrop-blur-xl lg:hidden"
          >
            <div className="relative overflow-hidden border-b border-ink/[0.06] bg-gradient-to-br from-[#fbf3e6] via-white to-[#f2f7f3] px-4 pb-4 pt-4">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -top-14 h-32 w-32 rounded-full bg-clay/[0.12]"
              />
              <div className="relative flex items-center gap-3">
                <UserAvatar
                  src={user.profilePhotoUrl}
                  className="h-11 w-11 ring-2 ring-white"
                  fallbackClassName="bg-clay/15 text-clay"
                  iconClassName="h-5 w-5"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[0.9375rem] font-semibold leading-tight text-ink">
                    {user.fullName}
                  </p>
                  <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-moss/[0.08] px-2 py-0.5 text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-moss">
                    <ShieldCheck className="h-2.5 w-2.5" strokeWidth={2.2} />
                    {roleLabel}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation"
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-ink/[0.08] bg-white/70 text-ink/55 transition-colors hover:bg-white hover:text-ink"
                >
                  <X className="h-4 w-4" strokeWidth={1.9} />
                </button>
              </div>
            </div>

            <nav
              aria-label="Resident mobile"
              className="flex-1 overflow-y-auto overscroll-contain p-2.5"
            >
              <p className="px-2.5 pb-1.5 pt-1 text-[0.75rem] font-semibold uppercase tracking-[0.16em] text-ink/35">
                Menu
              </p>
              <div className="space-y-0.5">
                {NAV_LINKS.map((link) => {
                  const active =
                    pathname === link.href ||
                    pathname.startsWith(`${link.href}/`);
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setMobileOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={`group relative flex items-center gap-3 rounded-2xl px-2.5 py-2 transition-colors ${
                        active
                          ? "bg-clay/[0.09] text-ink"
                          : "text-ink/70 hover:bg-ink/[0.04] hover:text-ink"
                      }`}
                    >
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-clay"
                        />
                      )}
                      <span
                        className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl transition-colors ${
                          active
                            ? "bg-clay text-paper shadow-[0_6px_14px_-8px_rgba(201,154,78,0.9)]"
                            : "bg-ink/[0.05] text-ink/55 group-hover:bg-ink/[0.07] group-hover:text-ink/70"
                        }`}
                      >
                        <link.icon className="h-4.5 w-4.5" strokeWidth={1.9} />
                      </span>
                      <span className="flex-1 text-[0.9375rem] font-medium">
                        {link.label}
                      </span>
                      <CountBadge count={counts[link.href] ?? 0} />
                      <ChevronRight
                        className={`h-3.5 w-3.5 transition-transform ${
                          active
                            ? "text-clay"
                            : "text-ink/20 group-hover:translate-x-0.5 group-hover:text-ink/35"
                        }`}
                        strokeWidth={2}
                      />
                    </Link>
                  );
                })}
              </div>

              <div className="mx-2.5 my-3 h-px bg-ink/[0.07]" />

              <p className="px-2.5 pb-1.5 text-[0.75rem] font-semibold uppercase tracking-[0.16em] text-ink/35">
                Your activity
              </p>
              <div className="space-y-0.5">
                {SECONDARY_LINKS.map((link) => {
                  const active = pathname === link.href;
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setMobileOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={`group flex items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-[0.8125rem] font-medium transition-colors ${
                        active
                          ? "bg-clay/[0.09] text-clay"
                          : "text-ink/65 hover:bg-ink/[0.04] hover:text-ink"
                      }`}
                    >
                      <link.icon
                        className={`h-4 w-4 ${
                          active ? "text-clay" : "text-clay/80"
                        }`}
                        strokeWidth={1.9}
                      />
                      <span className="flex-1">{link.label}</span>
                      <CountBadge count={counts[link.href] ?? 0} />
                      <ChevronRight
                        className="h-3.5 w-3.5 text-ink/20 transition-transform group-hover:translate-x-0.5 group-hover:text-ink/35"
                        strokeWidth={2}
                      />
                    </Link>
                  );
                })}
              </div>
            </nav>

            <div className="border-t border-ink/[0.06] bg-[#faf9f6] px-4 py-2.5 text-center text-[0.75rem] leading-relaxed text-ink/35">
              FuRescue · Mati City, Davao Oriental
            </div>
          </div>
          </>,
          document.body,
        )}

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Sign out of FuRescue?"
        description="You'll need to sign in again to see your reports and adoption applications."
        confirmLabel={signingOut ? "Signing out…" : "Sign out"}
        confirmDisabled={signingOut}
        onConfirm={signOut}
      />
    </header>
  );
}
