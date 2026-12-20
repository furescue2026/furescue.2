"use client";

import { Eye, EyeOff, KeyRound } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { OverlayCard } from "@/components/ui/overlay-card";
import { PasswordStrength } from "@/components/ui/password-strength";
import { useToast } from "@/components/ui/toast";

const INPUT =
  "h-9 w-full rounded-lg border border-ink/12 bg-white px-3 text-[0.8125rem] text-ink outline-none transition-colors placeholder:text-ink/30 focus:border-clay/50 focus:ring-2 focus:ring-clay/15";

function PasswordField({
  label,
  value,
  onChange,
  autoComplete,
  minLength,
  maxLength,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  minLength?: number;
  maxLength?: number;
  hint?: React.ReactNode;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <label className="block">
      <span className="mb-1 block text-[0.75rem] font-medium text-ink/60">{label}</span>
      <span className="relative block">
        <input
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          required
          minLength={minLength}
          maxLength={maxLength}
          className={`${INPUT} pr-10`}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          className="absolute right-1 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-md text-ink/35 transition-colors hover:bg-ink/[0.05] hover:text-ink/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay/30"
        >
          {visible ? (
            <EyeOff className="h-4 w-4" strokeWidth={1.8} />
          ) : (
            <Eye className="h-4 w-4" strokeWidth={1.8} />
          )}
        </button>
      </span>
      {hint}
    </label>
  );
}

export function ChangePasswordDialog({
  onClose,
  endpoint = "/api/admin/settings/password",
}: {
  onClose: () => void;
  endpoint?: string;
}) {
  const toast = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (newPassword.length < 8) {
      setError("Your new password must be at least 8 characters.");
      return;
    }
    if (newPassword.length > 72) {
      setError("Your new password must be at most 72 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("The confirmation does not match the new password.");
      return;
    }
    if (newPassword === currentPassword) {
      setError("Choose a new password that differs from your current one.");
      return;
    }

    setPending(true);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setError(
          body?.error?.message ??
            "The password could not be changed. Check your current password and try again.",
        );
        setPending(false);
        return;
      }

      onClose();
      toast.success("Password updated", {
        description: "Use the new password the next time you sign in.",
      });
    } catch {
      setError("The password could not be changed. Please try again.");
      setPending(false);
    }
  }

  return (
    <OverlayCard
      onClose={onClose}
      labelledBy="change-password-title"
      closeLabel="Close change password"
      eyebrow="Account security"
      title="Change password"
      titleClassName="text-[0.9375rem] font-semibold text-ink"
      panelClassName="max-w-lg"
    >
      <form
        onSubmit={submit}
        className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4 sm:p-5"
      >
        <div className="flex items-start gap-2.5 rounded-lg bg-ink/[0.02] px-3 py-2.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-ink/[0.05] text-ink/45">
            <KeyRound className="h-4 w-4" strokeWidth={1.8} />
          </span>
          <p className="text-[0.75rem] leading-[1.55] text-ink/50">
            Enter your previous password, then choose a new one and retype it to confirm. You
            stay signed in on this device.
          </p>
        </div>

        <PasswordField
          label="Previous password"
          value={currentPassword}
          onChange={setCurrentPassword}
          autoComplete="current-password"
        />

        <PasswordField
          label="New password"
          value={newPassword}
          onChange={setNewPassword}
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          hint={<PasswordStrength password={newPassword} />}
        />

        <PasswordField
          label="Retype new password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
        />

        <FormAlert message={error} />

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button type="button" size="md" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="md" disabled={pending}>
            {pending ? "Updating…" : "Update password"}
          </Button>
        </div>
      </form>
    </OverlayCard>
  );
}
