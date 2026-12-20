"use client";

import {
  BarChart3,
  CalendarCheck,
  History as HistoryIcon,
  Map as MapIcon,
  MapPin,
  MessageSquare,
  Settings,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo } from "react";

import { LogoMark, Wordmark } from "@/components/brand";
import { useNavSeen } from "@/components/ui/use-nav-seen";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  unseen?: number;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const BADGE_CAP = 9;

const COUNT_HREFS = ["/rescuer/queue", "/rescuer/messages"] as const;
interface RescuerSidebarProps {
  mobileOpen: boolean;
  assignedCount: number;
  unreadMessages: number;
  onCloseMobile: () => void;
}

function isActive(pathname: string, href: string): boolean {
  if (href === "/rescuer") return pathname === "/rescuer";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavLink({
  item,
  active,
  unseen: unseenCount,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  unseen: number;
  onNavigate: () => void;
}) {
  const Icon = item.icon;
  const unseen = active ? 0 : unseenCount;

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={`group relative flex items-center gap-3 rounded-lg px-3 py-2 text-[0.8125rem] transition-colors ${
        active
          ? "bg-clay/[0.08] font-medium text-ink"
          : "text-ink/60 hover:bg-ink/[0.04] hover:text-ink"
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute left-0 h-4 w-[3px] rounded-r-full bg-clay transition-opacity ${
          active ? "opacity-100" : "opacity-0"
        }`}
      />
      <Icon
        className={`h-[18px] w-[18px] shrink-0 ${active ? "text-clay" : "text-ink/40 group-hover:text-ink/70"}`}
        strokeWidth={1.7}
      />

      <span className="truncate">{item.label}</span>

      {unseen > 0 && (
        <span className="ml-auto grid h-4 min-w-4 place-items-center rounded-full bg-[#d64545] px-1 text-[0.75rem] font-semibold leading-none tabular-nums text-white">
          {unseen > BADGE_CAP ? `${BADGE_CAP}+` : unseen}
        </span>
      )}
    </Link>
  );
}

export function RescuerSidebar({
  mobileOpen,
  assignedCount,
  unreadMessages,
  onCloseMobile,
}: RescuerSidebarProps) {
  const pathname = usePathname();
  const counts = useMemo(
    () => ({
      "/rescuer/queue": assignedCount,
      "/rescuer/messages": unreadMessages,
    }),
    [assignedCount, unreadMessages],
  );
  const remaining = useNavSeen(
    "rescuer",
    counts,
    COUNT_HREFS.find((href) => isActive(pathname, href)) ?? null,
  );

  const groups: NavGroup[] = [
    {
      label: "Overview",
      items: [{ href: "/rescuer", label: "Dashboard", icon: CalendarCheck }],
    },
    {
      label: "Field work",
      items: [
        { href: "/rescuer/map", label: "Explore map", icon: MapIcon },
        { href: "/rescuer/queue", label: "Assign", icon: MapPin, unseen: assignedCount },
        {
          href: "/rescuer/history",
          label: "History",
          icon: HistoryIcon,
        },
        {
          href: "/rescuer/analytics",
          label: "Reports & analytics",
          icon: BarChart3,
        },
      ],
    },
    {
      label: "Community",
      items: [
        {
          href: "/rescuer/messages",
          label: "Chat",
          icon: MessageSquare,
          unseen: unreadMessages,
        },
        { href: "/rescuer/profile", label: "Profile", icon: UserRound },
        { href: "/rescuer/settings", label: "Settings", icon: Settings },
      ],
    },
  ];

  return (
    <aside
      aria-label="Rescuer navigation"
      className={`group fixed inset-y-0 left-0 z-50 flex w-[min(248px,85vw)] flex-col border-r border-ink/[0.08] bg-white text-ink transition-transform duration-300 ease-out lg:w-[236px] lg:translate-x-0 ${
        mobileOpen ? "translate-x-0" : "-translate-x-full"
      }`}
    >
      <div className="flex h-16 shrink-0 items-center px-4">
        <Link
          href="/rescuer"
          className="flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-clay/60"
          aria-label="FuRescue rescuer dashboard"
        >
          <LogoMark className="h-8 w-8 shrink-0" />
          <span>
            <Wordmark />
          </span>
        </Link>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 scrollbar-on-hover">
        {groups.map((group) => (
          <div key={group.label} className="mb-5 last:mb-0">
            <p className="mb-2 px-3 text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-ink/35">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.href}
                  item={item}
                  active={isActive(pathname, item.href)}
                  unseen={remaining(item.href, item.unseen ?? 0)}
                  onNavigate={onCloseMobile}
                />
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-ink/[0.07] px-4 py-3">
        <p className="text-[0.75rem] font-medium text-ink/55">Rescuer account</p>
        <p className="mt-0.5 text-[0.75rem] leading-relaxed text-ink/35">
          FuRescue field operations · Mati City, Davao Oriental
        </p>
      </div>
    </aside>
  );
}
