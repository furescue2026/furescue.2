"use client";

import { Camera, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { OverlayCard } from "@/components/ui/overlay-card";
import { PhoneInput } from "@/components/ui/phone-input";
import { useToast } from "@/components/ui/toast";
import { UserAvatar } from "@/components/ui/user-avatar";

const INPUT =
  "h-9 w-full rounded-lg border border-ink/12 bg-white px-3 text-[0.8125rem] text-ink outline-none transition-colors placeholder:text-ink/30 focus:border-clay/50 focus:ring-2 focus:ring-clay/15";

function toNationalDigits(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("63")) digits = `0${digits.slice(2)}`;
  else if (digits.startsWith("9") && digits.length <= 10) digits = `0${digits}`;
  return digits.slice(0, 11);
}

export interface EditableProfile {
  firstName: string;
  middleName: string | null;
  lastName: string;
  phoneNumber: string | null;
  profilePhotoUrl: string | null;
}

export function ProfileEditDialog({
  profile,
  endpoint = "/api/admin/settings/profile",
  onClose,
  onSaved,
  onRevert,
}: {
  profile: EditableProfile;
  endpoint?: string;
  onClose: () => void;
  onSaved: (next: EditableProfile) => void;
  onRevert: () => void;
}) {
  const toast = useToast();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [firstName, setFirstName] = useState(profile.firstName);
  const [middleName, setMiddleName] = useState(profile.middleName ?? "");
  const [lastName, setLastName] = useState(profile.lastName);
  const [phoneNumber, setPhoneNumber] = useState(profile.phoneNumber ?? "");
  const [phoneDigits, setPhoneDigits] = useState(() =>
    toNationalDigits(profile.phoneNumber ?? ""),
  );
  const [photoUrl, setPhotoUrl] = useState(profile.profilePhotoUrl);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function uploadPhoto(file: File) {
    setUploading(true);
    setError("");

    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch("/api/profile/uploads", {
        method: "POST",
        body: form,
      });
      const body = await response.json().catch(() => null);

      if (!response.ok || !body?.ok || !body.data?.url) {
        throw new Error(body?.error?.message ?? "Could not upload that photo.");
      }
      setPhotoUrl(body.data.url as string);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not upload that photo.",
      );
    } finally {
      setUploading(false);
    }
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!firstName.trim() || !lastName.trim()) {
      setError("First and last name are required.");
      return;
    }
    if (phoneDigits.length > 0 && !/^09\d{9}$/.test(phoneDigits)) {
      setError("Enter a complete 11-digit Philippine mobile number (09XXXXXXXXX).");
      return;
    }

    const payload: EditableProfile = {
      firstName: firstName.trim(),
      middleName: middleName.trim() || null,
      lastName: lastName.trim(),
      phoneNumber: phoneDigits ? phoneNumber : null,
      profilePhotoUrl: photoUrl,
    };

    // Apply instantly and close; the request continues in the background.
    onSaved(payload);
    onClose();

    void (async () => {
      try {
        const response = await fetch(endpoint, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            firstName: payload.firstName,
            middleName: payload.middleName ?? "",
            lastName: payload.lastName,
            phoneNumber: payload.phoneNumber ?? "",
            profilePhotoUrl: payload.profilePhotoUrl ?? "",
          }),
        });

        if (!response.ok) {
          const body = await response.json().catch(() => null);
          onRevert();
          toast.error("Profile not updated", {
            description:
              body?.error?.message ?? "Your previous details were restored. Please try again.",
          });
          return;
        }

        toast.success("Profile updated", {
          description: "Your account details are now up to date.",
        });
        router.refresh();
      } catch {
        onRevert();
        toast.error("Profile not updated", {
          description: "Your previous details were restored. Please try again.",
        });
      }
    })();
  }

  return (
    <OverlayCard
      onClose={onClose}
      labelledBy="edit-profile-title"
      closeLabel="Close edit profile"
      eyebrow="Account security"
      title="Edit profile"
      titleClassName="text-[0.9375rem] font-semibold text-ink"
      panelClassName="max-w-lg"
    >
      <form
        onSubmit={submit}
        className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4 sm:p-5"
      >
        <div className="flex items-center gap-3">
          <UserAvatar
            src={photoUrl}
            className="h-16 w-16"
            fallbackClassName="bg-clay/10 text-clay ring-1 ring-inset ring-clay/15"
            iconClassName="h-6 w-6"
          />
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-ink/12 bg-white px-2.5 text-[0.75rem] font-medium text-ink/65 transition-colors hover:border-ink/25 hover:text-ink disabled:opacity-50"
            >
              <Camera className="h-3.5 w-3.5" strokeWidth={1.8} />
              {uploading
                ? "Uploading…"
                : photoUrl
                  ? "Change photo"
                  : "Add photo"}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void uploadPhoto(file);
              }}
            />
            <p className="mt-1.5 text-[0.75rem] text-ink/40">
              JPG, PNG, or WebP up to 5 MB.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-lg bg-ink/[0.02] px-3 py-2.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-ink/[0.05] text-ink/45">
            <UserRound className="h-4 w-4" strokeWidth={1.8} />
          </span>
          <p className="text-[0.75rem] leading-[1.55] text-ink/50">
            Update your own name and contact number. Email and role stay managed from Users
            &amp; access.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-[0.75rem] font-medium text-ink/60">
              First name
            </span>
            <input
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              autoComplete="given-name"
              required
              maxLength={60}
              className={INPUT}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[0.75rem] font-medium text-ink/60">
              Last name
            </span>
            <input
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              autoComplete="family-name"
              required
              maxLength={60}
              className={INPUT}
            />
          </label>
        </div>

        <label className="block">
          <span className="mb-1 block text-[0.75rem] font-medium text-ink/60">
            Middle name <span className="font-normal text-ink/35">(optional)</span>
          </span>
          <input
            value={middleName}
            onChange={(event) => setMiddleName(event.target.value)}
            autoComplete="additional-name"
            maxLength={60}
            className={INPUT}
          />
        </label>

        <div>
          <span className="mb-1 block text-[0.75rem] font-medium text-ink/60">
            Phone number <span className="font-normal text-ink/35">(optional)</span>
          </span>
          <PhoneInput
            name="phoneNumber"
            id="profile-phone"
            defaultValue={profile.phoneNumber ?? ""}
            onChange={(e164, digits) => {
              setPhoneNumber(e164);
              setPhoneDigits(digits);
            }}
          />
        </div>

        <FormAlert message={error} />

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button type="button" size="md" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="md" disabled={uploading}>
            Save profile
          </Button>
        </div>
      </form>
    </OverlayCard>
  );
}
