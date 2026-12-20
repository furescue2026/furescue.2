"use client";

import {
  CalendarDays,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  Phone,
  UserRound,
} from "lucide-react";
import { useRef, useState } from "react";

import {
  ChangePasswordDialog,
} from "@/components/admin/settings/change-password-dialog";
import {
  ProfileEditDialog,
  type EditableProfile,
} from "@/components/admin/settings/profile-edit-dialog";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/user-avatar";

interface RescuerSettingsPanelProps {
  profile: EditableProfile;
  email: string;
  barangayName: string | null;
  memberSince: string;
}

/** Rescuer account settings: profile details and password. */
export function RescuerSettingsPanel({
  profile: initialProfile,
  email,
  barangayName,
  memberSince,
}: RescuerSettingsPanelProps) {
  const [profile, setProfile] = useState(initialProfile);
  const [editing, setEditing] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const beforeEdit = useRef(initialProfile);

  const fullName = [profile.firstName, profile.middleName, profile.lastName]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="w-full space-y-5">
      <header>
        <p className="flex items-center gap-2 text-[0.75rem] font-medium uppercase tracking-[0.16em] text-clay">
          <span aria-hidden="true" className="h-px w-7 bg-clay/50" />
          Account
        </p>
        <h1 className="mt-3 font-display text-[clamp(1.9rem,4.4vw,2.75rem)] leading-[1.02] tracking-[-0.035em] text-ink">
          Settings
        </h1>
        <p className="mt-2 max-w-[52ch] text-[0.8125rem] leading-relaxed text-ink/50">
          Update your rescuer profile details and keep your account secure.
        </p>
      </header>

      <section className="overflow-hidden rounded-2xl border border-ink/[0.07] bg-white">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ink/[0.06] px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <UserAvatar
              src={profile.profilePhotoUrl}
              className="h-12 w-12"
              fallbackClassName="bg-moss/10 text-moss ring-1 ring-inset ring-moss/15"
              iconClassName="h-5 w-5"
            />
            <div className="min-w-0">
              <p className="truncate text-[0.875rem] font-semibold text-ink">
                {fullName}
              </p>
              <p className="truncate text-[0.75rem] text-ink/45">{email}</p>
            </div>
          </div>
          <Button size="sm" variant="secondary" onClick={() => {
            beforeEdit.current = profile;
            setEditing(true);
          }}>
            Edit profile
          </Button>
        </div>

        <div className="divide-y divide-ink/[0.06] px-5">
          <AccountRow icon={UserRound} label="Full name" value={fullName} />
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

      <section className="rounded-2xl border border-ink/[0.07] bg-white px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-ink/[0.04] text-ink/45">
              <KeyRound className="h-4 w-4" strokeWidth={1.8} />
            </span>
            <div>
              <p className="text-[0.8125rem] font-medium text-ink/75">Password</p>
              <p className="mt-0.5 max-w-[48ch] text-[0.75rem] leading-[1.55] text-ink/45">
                You will need your current password to set a new one.
              </p>
            </div>
          </div>
          <Button size="md" variant="secondary" onClick={() => setChangingPassword(true)}>
            Change password
          </Button>
        </div>
      </section>

      {editing && (
        <ProfileEditDialog
          profile={profile}
          endpoint="/api/auth/me"
          onClose={() => setEditing(false)}
          onSaved={(next) => setProfile(next)}
          onRevert={() => setProfile(beforeEdit.current)}
        />
      )}

      {changingPassword && (
        <ChangePasswordDialog
          endpoint="/api/auth/password"
          onClose={() => setChangingPassword(false)}
        />
      )}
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
