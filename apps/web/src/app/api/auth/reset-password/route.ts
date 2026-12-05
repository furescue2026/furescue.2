import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { authService, isAppError, resetPasswordSchema } from "@furescue/core";

import {
  clearPasswordResetCookie,
  readPasswordReset,
  readPasswordResetToken,
  resetCodeMatches,
} from "@/lib/auth/password-reset";

const resetSchema = resetPasswordSchema.extend({
  // Mobile carries the opaque reset token; the web uses its cookie.
  token: z.string().min(1).optional(),
});

function errorResponse(code: string, message: string, status: number) {
  return NextResponse.json({ ok: false, error: { code, message } }, { status });
}

export async function POST(request: NextRequest) {
  const parsed = resetSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return errorResponse(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Check the code and your new password",
      422,
    );
  }

  const pending = parsed.data.token
    ? readPasswordResetToken(parsed.data.token)
    : await readPasswordReset();
  if (!pending) {
    return errorResponse(
      "RESET_EXPIRED",
      "Your reset code expired. Enter your email again to get a new code.",
      400,
    );
  }

  if (!resetCodeMatches(pending.codeHash, pending.email, parsed.data.code)) {
    return errorResponse(
      "INVALID_CODE",
      "That code isn't correct. Check your email and try again.",
      400,
    );
  }

  try {
    await authService.resetPassword(pending.userId, parsed.data.newPassword);
    const response = NextResponse.json({
      ok: true,
      data: { status: "password_reset" },
    });
    clearPasswordResetCookie(response);
    return response;
  } catch (error) {
    if (isAppError(error)) {
      return errorResponse(error.code, error.message, error.statusCode);
    }
    console.error("[auth/reset-password]", error);
    return errorResponse(
      "INTERNAL_ERROR",
      "We couldn't reset your password. Please try again.",
      500,
    );
  }
}
