import {
  ArrowUpRight,
  ChartColumn,
  ClipboardList,
  Heart,
  PawPrint,
} from "lucide-react";
import Link from "next/link";

import { ChatRailList } from "@/components/messages/chat-rail-list";

export interface RightRailPet {
  id: string;
  name: string | null;
  animalCode: string;
  species: string;
  image: string | null;
}

export interface RightRailChat {
  id: string;
  contactId: string;
  name: string;
  photo: string | null;
  online: boolean;
  lastMessage: string;
  outgoing: boolean;
  timeLabel: string;
  unreadCount: number;
}

interface ResidentRightRailProps {
  currentUserId: string;
  stats: {
    reports: number;
    applications: number;
  };
  pets: RightRailPet[];
  chats: RightRailChat[];
}

/** Facebook-style right rail: quick stats, adoption spotlight, and chats. */
export function ResidentRightRail({
  currentUserId,
  stats,
  pets,
  chats,
}: ResidentRightRailProps) {
  return (
    <aside className="fixed bottom-0 right-0 top-[100px] z-40 hidden w-[312px] overflow-y-auto px-4 pb-6 xl:block">
      <div className="space-y-4 pt-2">
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B2E1C] to-[#165B37] p-4 text-paper">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-[#7CC79A]/15"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 -left-10 h-28 w-28 rounded-full bg-[#C99A4E]/10"
          />

          <div className="relative flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-white/10 text-[#A9D8BB] ring-1 ring-inset ring-white/10">
                <ChartColumn className="h-3.5 w-3.5" strokeWidth={2} />
              </span>
              <span className="text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-[#A9D8BB]">
                Your activity
              </span>
            </span>
            <Link
              href="/profile#activity"
              aria-label="View your full activity"
              className="grid h-7 w-7 place-items-center rounded-full bg-white/10 text-[#A9D8BB] ring-1 ring-inset ring-white/10 transition-colors hover:bg-white/20 hover:text-white"
            >
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} />
            </Link>
          </div>

          <div className="relative mt-4 flex items-stretch">
            <BannerStat
              icon={ClipboardList}
              value={stats.reports}
              label="Reports"
            />
            <span aria-hidden="true" className="mx-3 w-px bg-white/10" />
            <BannerStat
              icon={Heart}
              value={stats.applications}
              label="Applications"
            />
          </div>

          <p className="relative mt-4 border-t border-white/10 pt-3 text-[0.75rem] leading-relaxed text-paper/55">
            Your community record with FuRescue — reviewed and kept up to date.
          </p>
        </section>

        <section className="rounded-2xl border border-ink/[0.07] bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[0.8125rem] font-semibold uppercase tracking-[0.08em] text-ink/40">
              Ready for adoption
            </h2>
            <Link
              href="/adopt"
              className="inline-flex items-center gap-0.5 text-[0.75rem] font-medium text-clay transition-colors hover:text-moss"
            >
              See all
              <ArrowUpRight className="h-3 w-3" strokeWidth={2} />
            </Link>
          </div>

          {pets.length === 0 ? (
            <p className="mt-3 text-[0.75rem] leading-relaxed text-ink/45">
              No animals are listed for adoption right now. Check back soon.
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {pets.map((pet) => (
                <li key={pet.id}>
                  <Link
                    href="/adopt"
                    className="group flex items-center gap-2.5"
                  >
                    <span className="h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-ink/[0.06]">
                      {pet.image ? (
                        <img
                          src={pet.image}
                          alt=""
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <span className="grid h-full w-full place-items-center text-ink/30">
                          <PawPrint className="h-4 w-4" strokeWidth={1.7} />
                        </span>
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[0.8125rem] font-medium text-ink transition-colors group-hover:text-clay">
                        {pet.name ?? pet.animalCode}
                      </span>
                      <span className="mt-0.5 block truncate text-[0.75rem] text-ink/45">
                        {pet.species === "dog" ? "Dog" : "Cat"} · Mati City
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-ink/[0.07] bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[0.8125rem] font-semibold uppercase tracking-[0.08em] text-ink/40">
              Chats
            </h2>
            <span className="text-[0.75rem] font-medium text-ink/35">
              Latest
            </span>
          </div>

          <ChatRailList currentUserId={currentUserId} initialChats={chats} />
        </section>
      </div>
    </aside>
  );
}

function BannerStat({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof ClipboardList;
  label: string;
  value: number;
}) {
  return (
    <span className="min-w-0 flex-1">
      <span className="mb-1.5 flex items-center gap-1 text-[#A9D8BB]">
        <Icon className="h-3 w-3" strokeWidth={2} />
        <span className="truncate text-[0.75rem] font-medium uppercase tracking-[0.1em]">
          {label}
        </span>
      </span>
      <span className="block font-display text-[1.75rem] leading-none tracking-[-0.02em] text-paper tabular-nums">
        {value}
      </span>
    </span>
  );
}
