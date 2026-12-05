import { useState } from "react";

import { authRepository } from "@/data";
import { evaluatePassword } from "@/domain/auth-validation";
import type { AuthRepository } from "@/domain/ports";

export type ForgotPasswordStep = "email" | "code" | "password" | "done";

export interface ForgotPasswordViewModelOptions {
  repository?: AuthRepository;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Presentation logic for the mobile forgot-password flow. */
export function useForgotPasswordViewModel({
  repository = authRepository,
}: ForgotPasswordViewModelOptions = {}) {
  const [step, setStep] = useState<ForgotPasswordStep>("email");
  const [email, setEmail] = useState("");
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  const [resending, setResending] = useState(false);
  const [formError, setFormError] = useState("");
  const [message, setMessage] = useState("");

  const strength = evaluatePassword(newPassword);
  const passwordsMatch =
    confirmPassword.length > 0 && newPassword === confirmPassword;
  const showMismatch = confirmPassword.length > 0 && !passwordsMatch;

  const sendCode = async () => {
    if (pending) return;

    const target = email.trim();
    if (!EMAIL_PATTERN.test(target)) {
      setFormError("Enter a valid email address.");
      return;
    }

    setPending(true);
    setFormError("");
    setMessage("");

    try {
      const ticket = await repository.requestPasswordReset(target);
      setResetToken(ticket.resetToken);
      setCode("");
      setStep("code");
      setMessage(
        "If that email has a FuRescue account, a 6-digit code is on its way.",
      );
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "We couldn't send the reset code. Please try again.",
      );
    } finally {
      setPending(false);
    }
  };

  /** Verifies the code first; the password fields appear only after this succeeds. */
  const verifyCode = async () => {
    if (pending) return;

    if (!/^\d{6}$/.test(code.trim())) {
      setFormError("Enter the 6-digit code from your email.");
      return;
    }

    setPending(true);
    setFormError("");
    setMessage("");

    try {
      await repository.verifyResetCode({
        resetToken: resetToken ?? "",
        code: code.trim(),
      });
      setStep("password");
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "That code isn't correct. Check your email and try again.",
      );
    } finally {
      setPending(false);
    }
  };

  const resendCode = async () => {
    if (resending) return;

    setResending(true);
    setFormError("");
    setMessage("");

    try {
      const ticket = await repository.resendResetCode(resetToken ?? "");
      setResetToken(ticket.resetToken);
      setCode("");
      setMessage("A new code is on its way. Check your inbox.");
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "We couldn't send a new code. Please try again.",
      );
    } finally {
      setResending(false);
    }
  };

  const resetPassword = async () => {
    if (pending) return;

    if (strength.level !== "strong") {
      setFormError("Choose a strong password that meets all five requirements.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setFormError("Passwords do not match.");
      return;
    }

    setPending(true);
    setFormError("");

    try {
      await repository.resetPassword({
        resetToken: resetToken ?? "",
        code: code.trim(),
        newPassword,
      });
      setStep("done");
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "We couldn't reset your password. Please try again.",
      );
    } finally {
      setPending(false);
    }
  };

  const editEmail = () => {
    setStep("email");
    setResetToken(null);
    setCode("");
    setFormError("");
    setMessage("");
  };

  return {
    step,
    email,
    setEmail,
    code,
    setCode,
    newPassword,
    setNewPassword,
    confirmPassword,
    setConfirmPassword,
    showPassword,
    setShowPassword,
    showConfirm,
    setShowConfirm,
    strength,
    passwordsMatch,
    showMismatch,
    pending,
    resending,
    formError,
    message,
    sendCode,
    verifyCode,
    resendCode,
    resetPassword,
    editEmail,
  };
}
