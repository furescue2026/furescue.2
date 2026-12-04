"use client";

import {
  GraduationCap,
  Heart,
  Home,
  MapPin,
  MessageSquare,
  PawPrint,
  Siren,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  RESIDENT_BADGE_CAP,
  useResidentNavCounts,
} from "@/components/resident/use-resident-nav-counts";

const NAV_ITEMS = [
  { href: "/feed", label: "Your feed", icon: Home },
  { href: "/messages", label: "Chat", icon: MessageSquare },
  { href: "/learn", label: "Learning", icon: GraduationCap },
  { href: "/report", label: "Report an animal", icon: Siren },
  { href: "/adopt", label: "Adopt an animal", icon: Heart },
  { href: "/profile", label: "Profile", icon: UserRound },
];

function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="ml-auto grid h-4 min-w-4 place-items-center rounded-full bg-[#d64545] px-1 text-[0.75rem] font-semibold leading-none tabular-nums text-white">
      {count > RESIDENT_BADGE_CAP ? `${RESIDENT_BADGE_CAP}+` : count}
    </span>
  );
}

export function ResidentSidebar({ bordered = false }: { bordered?: boolean }) {
  const pathname = usePathname();
  const counts = useResidentNavCounts();

  return (
    <aside
      className={`fixed bottom-0 left-0 top-[100px] z-40 hidden w-[268px] flex-col overflow-y-auto px-4 pt-2 lg:flex ${
        bordered ? "border-r border-ink/[0.07]" : ""
      }`}
    >
      <nav aria-label="Resident shortcuts">
        {NAV_ITEMS.map((item) => {
          const active =
            item.href !== "/#adopt" &&
            (pathname === item.href || pathname.startsWith(`${item.href}/`));
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-xl px-2.5 py-2.5 transition-colors ${
                active
                  ? "bg-clay/[0.09] text-clay"
                  : "text-ink/75 hover:bg-ink/[0.04] hover:text-ink"
              }`}
            >
              <span
                className={`grid h-9 w-9 place-items-center rounded-full ${
                  active ? "bg-clay/15 text-clay" : "bg-ink/[0.05] text-ink/55"
                }`}
              >
                <item.icon className="h-4.5 w-4.5" strokeWidth={1.9} />
              </span>
              <span className="flex-1 text-[0.9375rem] font-medium">{item.label}</span>
              <CountBadge count={counts[item.href] ?? 0} />
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto pb-2">
        <span aria-hidden="true" className="mx-2.5 my-3 block h-px bg-ink/[0.07]" />

        <div className="space-y-1">
          <Link
            href="/reports"
          className="flex items-center gap-2.5 rounded-lg px-1.5 py-2 text-[0.8125rem] font-medium text-ink/70 transition-colors hover:bg-ink/[0.04] hover:text-ink"
        >
          <MapPin className="h-4 w-4 text-clay" strokeWidth={1.9} />
          <span className="flex-1">My reports</span>
          <CountBadge count={counts["/reports"] ?? 0} />
        </Link>
        <Link
          href="/applications"
          className="flex items-center gap-2.5 rounded-lg px-1.5 py-2 text-[0.8125rem] font-medium text-ink/70 transition-colors hover:bg-ink/[0.04] hover:text-ink"
        >
          <PawPrint className="h-4 w-4 text-clay" strokeWidth={1.9} />
          <span className="flex-1">My applications</span>
          <CountBadge count={counts["/applications"] ?? 0} />
        </Link>
      </div>

      <span aria-hidden="true" className="mx-2.5 my-3 block h-px bg-ink/[0.07]" />

        <p className="px-2.5 text-[0.75rem] leading-relaxed text-ink/35">
          FuRescue · Mati City, Davao Oriental. Reports, rescues, and adoption
          updates for the animals of Davao Oriental.
        </p>
      </div>
    </aside>
  );
}
