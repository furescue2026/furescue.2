"use client";

import { ArrowRight, Check, Eye, EyeOff, Loader2, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { FormAlert } from "@/components/ui/form-alert";
import { PasswordStrength } from "@/components/ui/password-strength";
import { evaluatePassword } from "@/lib/password";

const inputClass =
  "mt-2 h-11 w-full rounded-xl border border-ink/15 bg-white px-4 text-[0.9375rem] text-ink outline-none transition-colors placeholder:text-ink/35 focus:border-clay focus:ring-4 focus:ring-clay/15";

interface ForgotPasswordFormProps {
  email?: string;
}

export function ForgotPasswordForm({ email = "" }: ForgotPasswordFormProps) {
  const [step, setStep] = useState<"email" | "code" | "password" | "done">(
    "email",
  );
  const [resetEmail, setResetEmail] = useState(email);
  const [pending, setPending] = useState(false);
  const [resending, setResending] = useState(false);
  const [formError, setFormError] = useState("");
  const [message, setMessage] = useState("");

  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const strength = evaluatePassword(newPassword);
  const passwordsMatch =
    confirmPassword.length > 0 && newPassword === confirmPassword;
  const showMismatch = confirmPassword.length > 0 && !passwordsMatch;

  async function handleSendCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setMessage("");

    const data = new FormData(event.currentTarget);
    const targetEmail = String(data.get("email") ?? "").trim();

    setPending(true);
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: targetEmail }),
      });
      const body = await response.json();

      if (!response.ok) {
        setFormError(
          body?.error?.message ??
            "We couldn't send the reset code. Please try again.",
        );
        return;
      }

      setResetEmail(targetEmail);
      setCode("");
      setStep("code");
      setMessage(
        "If that email has a FuRescue account, a 6-digit code is on its way.",
      );
    } catch {
      setFormError("Network error. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  async function handleResend() {
    setFormError("");
    setMessage("");
    setResending(true);
    try {
      const response = await fetch("/api/auth/forgot-password/resend", {
        method: "POST",
      });
      const body = await response.json();

      if (!response.ok) {
        setFormError(
          body?.error?.message ?? "We couldn't send a new code. Try again.",
        );
        return;
      }

      setCode("");
      setMessage("A new code is on its way. Check your inbox.");
    } catch {
      setFormError("Network error. Check your connection and try again.");
    } finally {
      setResending(false);
    }
  }

  /** Step 2: verify the emailed code before revealing the password fields. */
  async function handleVerifyCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setMessage("");

    if (!/^\d{6}$/.test(code.trim())) {
      setFormError("Enter the 6-digit code from your email.");
      return;
    }

    setPending(true);
    try {
      const response = await fetch("/api/auth/forgot-password/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: code.trim() }),
      });
      const body = await response.json();

      if (!response.ok) {
        setFormError(
          body?.error?.message ??
            "That code isn't correct. Check your email and try again.",
        );
        return;
      }

      setStep("password");
    } catch {
      setFormError("Network error. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  /** Step 3: the code was verified, so set the new password. */
  async function handleReset(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setMessage("");

    if (strength.level !== "strong") {
      setFormError("Choose a strong password that meets all five requirements.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setFormError("Passwords do not match.");
      return;
    }

    setPending(true);
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: code.trim(), newPassword }),
      });
      const body = await response.json();

      if (!response.ok) {
        setFormError(
          body?.error?.message ??
            "We couldn't reset your password. Please try again.",
        );
        return;
      }

      setStep("done");
    } catch {
      setFormError("Network error. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  if (step === "done") {
    return (
      <div className="mt-8">
        <div className="flex items-center gap-3 rounded-2xl border border-moss/25 bg-moss/[0.06] px-4 py-3.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-moss text-paper">
            <Check className="h-4 w-4" strokeWidth={2.5} />
          </span>
          <p className="text-[0.875rem] leading-[1.5] text-ink/75">
            Your password has been changed. You can now sign in with your new
            password.
          </p>
        </div>

        <Link
          href="/login"
          className="group mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ink text-[0.9375rem] font-medium text-paper transition-colors hover:bg-moss"
        >
          Back to log in
          <ArrowRight
            className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
            strokeWidth={1.8}
          />
        </Link>
      </div>
    );
  }

  if (step === "code") {
    return (
      <form onSubmit={handleVerifyCode} className="mt-8">
        <button
          type="button"
          onClick={() => {
            setStep("email");
            setFormError("");
            setMessage("");
          }}
          className="inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-ink/60 transition-colors hover:text-ink"
        >
          <ArrowRight className="h-3.5 w-3.5 rotate-180" strokeWidth={1.8} />
          Use a different email
        </button>

        <p className="mt-5 text-[0.9375rem] leading-[1.6] text-ink/65">
          We sent a 6-digit code to{" "}
          <span className="font-medium text-ink">{resetEmail}</span>. Enter it
          below to verify it&apos;s you.
        </p>

        <div className="mt-5">
          <label htmlFor="resetCode" className="label text-ink/55">
            Verification code
          </label>
          <input
            id="resetCode"
            name="code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            maxLength={6}
            required
            autoFocus
            value={code}
            onChange={(event) =>
              setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
            }
            placeholder="123456"
            className={`${inputClass} text-center text-2xl tracking-[0.35em]`}
          />
        </div>

        <button
          type="submit"
          disabled={pending}
          className="group mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ink text-[0.9375rem] font-medium text-paper transition-colors hover:bg-moss disabled:cursor-not-allowed disabled:opacity-70"
        >
          {pending ? (
            <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.8} />
          ) : (
            <>
              Verify code
              <ArrowRight
                className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
                strokeWidth={1.8}
              />
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleResend}
          disabled={resending}
          className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-full text-[0.8125rem] font-medium text-ink/70 transition-colors hover:text-ink disabled:opacity-60"
        >
          {resending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.8} />
          ) : null}
          Didn&apos;t get a code? Send a new one
        </button>

        <FormAlert message={formError} />
        <FormAlert message={message} variant="info" />
      </form>
    );
  }

  if (step === "password") {
    return (
      <form onSubmit={handleReset} className="mt-8">
        <div className="flex items-center gap-2.5 rounded-xl border border-moss/25 bg-moss/[0.06] px-3.5 py-2.5">
          <Check className="h-4 w-4 shrink-0 text-moss" strokeWidth={2.5} />
          <p className="text-[0.8125rem] leading-[1.5] text-ink/70">
            Code verified. Choose your new password.
          </p>
        </div>

        <div className="mt-5">
          <label htmlFor="newPassword" className="label text-ink/55">
            New password
          </label>
          <div className="relative">
            <input
              id="newPassword"
              name="newPassword"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              placeholder="Create a strong password"
              className={`${inputClass} pr-12`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-1.5 top-1/2 mt-1 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-ink/50 transition-colors hover:bg-ink/5 hover:text-ink"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" strokeWidth={1.7} />
              ) : (
                <Eye className="h-4 w-4" strokeWidth={1.7} />
              )}
            </button>
          </div>
          <PasswordStrength password={newPassword} />
        </div>

        <div className="mt-4">
          <label htmlFor="confirmNewPassword" className="label text-ink/55">
            Confirm new password
          </label>
          <div className="relative">
            <input
              id="confirmNewPassword"
              name="confirmNewPassword"
              type={showConfirm ? "text" : "password"}
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              placeholder="Re-enter your password"
              aria-invalid={showMismatch}
              className={`${inputClass} pr-12 ${
                confirmPassword
                  ? passwordsMatch
                    ? "border-moss/50 focus:border-moss focus:ring-moss/15"
                    : "border-[#c0543f]/50 focus:border-[#c0543f] focus:ring-[#c0543f]/15"
                  : ""
              }`}
            />
            <span className="absolute right-11 top-1/2 mt-1 flex -translate-y-1/2 items-center">
              {confirmPassword ? (
                passwordsMatch ? (
                  <Check className="h-4 w-4 text-moss" strokeWidth={2.2} />
                ) : (
                  <X className="h-4 w-4 text-[#c0543f]" strokeWidth={2.2} />
                )
              ) : null}
            </span>
            <button
              type="button"
              onClick={() => setShowConfirm((value) => !value)}
              aria-label={showConfirm ? "Hide password" : "Show password"}
              className="absolute right-1.5 top-1/2 mt-1 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-ink/50 transition-colors hover:bg-ink/5 hover:text-ink"
            >
              {showConfirm ? (
                <EyeOff className="h-4 w-4" strokeWidth={1.7} />
              ) : (
                <Eye className="h-4 w-4" strokeWidth={1.7} />
              )}
            </button>
          </div>
          <p
            aria-live="polite"
            className={`mt-1.5 text-[0.6875rem] leading-[1.5] ${
              showMismatch ? "text-[#c0543f]" : "text-moss"
            } ${confirmPassword ? "" : "sr-only"}`}
          >
            {passwordsMatch ? "Passwords match" : "Passwords do not match"}
          </p>
        </div>

        <button
          type="submit"
          disabled={pending}
          className="group mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ink text-[0.9375rem] font-medium text-paper transition-colors hover:bg-moss disabled:cursor-not-allowed disabled:opacity-70"
        >
          {pending ? (
            <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.8} />
          ) : (
            <>
              Change password
              <ArrowRight
                className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
                strokeWidth={1.8}
              />
            </>
          )}
        </button>

        <FormAlert message={formError} />
      </form>
    );
  }

  return (
    <form onSubmit={handleSendCode} className="mt-8">
      <div>
        <label htmlFor="email" className="label text-ink/55">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={email}
          placeholder="you@example.com"
          className={inputClass}
        />
      </div>

      <button
        type="submit"
        disabled={pending}
        className="group mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ink text-[0.9375rem] font-medium text-paper transition-colors hover:bg-moss disabled:cursor-not-allowed disabled:opacity-70"
      >
        {pending ? (
          <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.8} />
        ) : (
          <>
            Send verification code
            <ArrowRight
              className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
              strokeWidth={1.8}
            />
          </>
        )}
      </button>

      <FormAlert message={formError} />

      <p className="mt-5 border-t border-ink/10 pt-4 text-center text-[0.8125rem] text-ink/60">
        Remembered it?{" "}
        <Link
          href="/login"
          className="link-line font-medium text-ink transition-colors hover:text-clay"
        >
          Log in
        </Link>
      </p>
    </form>
  );
}
