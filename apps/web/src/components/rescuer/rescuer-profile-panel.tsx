"use client";

import {
  CalendarDays,
  Lock,
  Mail,
  MapPin,
  Phone,
} from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";

import {
  ProfileEditDialog,
  type EditableProfile,
} from "@/components/admin/settings/profile-edit-dialog";
import { UserAvatar } from "@/components/ui/user-avatar";

interface RescuerProfilePanelProps {
  profile: EditableProfile;
  email: string;
  barangayName: string | null;
  memberSince: string;
  stats: { open: number; active: number; completed: number };
}

/** Rescuer profile hero, activity summary, and account details with inline edit. */
export function RescuerProfilePanel({
  profile: initialProfile,
  email,
  barangayName,
  memberSince,
  stats,
}: RescuerProfilePanelProps) {
  const [profile, setProfile] = useState(initialProfile);
  const [open, setOpen] = useState(false);
  const beforeEdit = useRef(initialProfile);

  const fullName = [profile.firstName, profile.middleName, profile.lastName]
    .filter(Boolean)
    .join(" ");

  function openEditor() {
    beforeEdit.current = profile;
    setOpen(true);
  }

  return (
    <div className="min-w-0 space-y-5">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B2E1C] to-[#165B37] p-5 text-paper shadow-[0_24px_50px_-34px_rgba(11,46,28,0.7)] sm:p-6">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-16 h-44 w-44 rounded-full bg-[#7CC79A]/15"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 -left-10 h-40 w-40 rounded-full bg-[#7CC79A]/10"
        />

        <div className="relative flex items-center gap-4">
          <UserAvatar
            src={profile.profilePhotoUrl}
            className="h-14 w-14 shrink-0 ring-2 ring-white/15 sm:h-16 sm:w-16"
            fallbackClassName="bg-[#A9D8BB] text-[#0B2E1C]"
            iconClassName="h-7 w-7"
          />
          <div className="min-w-0 flex-1">
            <h2 className="truncate font-display text-xl leading-tight tracking-[-0.02em] sm:text-2xl">
              {fullName}
            </h2>
            <p className="mt-1 text-[0.75rem] font-medium uppercase tracking-[0.12em] text-[#A9D8BB]">
              Rescue team
            </p>
            <p className="mt-1 flex items-center gap-1.5 truncate text-[0.75rem] text-paper/55">
              <MapPin className="h-3.5 w-3.5" strokeWidth={1.8} />
              {barangayName ?? "Mati City"}
            </p>
          </div>
          <button
            type="button"
            onClick={openEditor}
            className="shrink-0 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[0.75rem] font-medium text-paper transition-colors hover:bg-white/20"
          >
            Edit profile
          </button>
        </div>

        <div className="relative mt-5 border-t border-white/10 pt-4">
          <p className="flex items-center gap-2 truncate text-[0.8125rem] text-paper/70">
            <Mail className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
            {email}
          </p>
          <p className="mt-2 flex items-center gap-2 text-[0.75rem] text-paper/45">
            <CalendarDays className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
            Member since {memberSince}
          </p>
        </div>
      </section>

      <section>
        <div className="mb-2.5 flex items-baseline justify-between">
          <h2 className="text-[0.875rem] font-medium text-ink">
            Current activity
          </h2>
          <Link
            href="/rescuer/queue"
            className="text-[0.75rem] font-medium text-clay transition-colors hover:text-moss"
          >
            View queue
          </Link>
        </div>
        <div className="grid grid-cols-[repeat(3,minmax(0,1fr))] gap-2 sm:gap-2.5">
          <StatCard label="Open" value={stats.open} />
          <StatCard label="Active" value={stats.active} />
          <StatCard label="Completed" value={stats.completed} />
        </div>
      </section>

      <section>
        <div className="mb-2.5 flex items-baseline justify-between">
          <h2 className="text-[0.875rem] font-medium text-ink">
            Account details
          </h2>
          <span className="text-[0.75rem] uppercase tracking-[0.1em] text-ink/40">
            Private
          </span>
        </div>
        <div className="divide-y divide-ink/[0.06] overflow-hidden rounded-2xl border border-ink/[0.07] bg-white px-4">
          <AccountRow
            icon={Mail}
            label="Email"
            value={email}
            hint="Managed by FuRescue"
            locked
          />
          <AccountRow
            icon={Phone}
            label="Phone"
            value={profile.phoneNumber ?? "Not set"}
          />
          <AccountRow
            icon={MapPin}
            label="Barangay"
            value={barangayName ?? "Not set"}
          />
          <AccountRow
            icon={CalendarDays}
            label="Member since"
            value={memberSince}
          />
        </div>
      </section>

      {open && (
        <ProfileEditDialog
          profile={profile}
          endpoint="/api/auth/me"
          onClose={() => setOpen(false)}
          onSaved={(next) => setProfile(next)}
          onRevert={() => setProfile(beforeEdit.current)}
        />
      )}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="min-w-0 rounded-2xl border border-ink/[0.07] bg-white px-2.5 py-3 sm:px-3.5">
      <p className="font-display text-xl leading-none text-ink sm:text-2xl">{value}</p>
      <p className="mt-1 truncate text-[0.75rem] font-medium uppercase leading-snug tracking-[0.04em] text-ink/45 sm:text-[0.75rem] sm:tracking-[0.06em]">
        {label}
      </p>
    </div>
  );
}

function AccountRow({
  icon: Icon,
  label,
  value,
  hint,
  locked,
}: {
  icon: typeof Mail;
  label: string;
  value: string;
  hint?: string;
  locked?: boolean;
}) {
  return (
    <div className="flex items-center gap-3 py-3">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-moss/[0.08] text-moss">
        <Icon className="h-4 w-4" strokeWidth={1.9} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[0.75rem] font-medium uppercase tracking-[0.1em] text-ink/40">
          {label}
        </p>
        <p className="mt-0.5 truncate text-[0.8125rem] font-medium text-ink">
          {value}
        </p>
        {hint && <p className="mt-0.5 text-[0.75rem] text-ink/45">{hint}</p>}
      </div>
      {locked && <Lock className="h-3.5 w-3.5 text-ink/35" strokeWidth={1.9} />}
    </div>
  );
}
