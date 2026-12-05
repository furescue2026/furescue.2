import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import {
  createPasswordResetToken,
  generateResetCode,
  hashResetCode,
  PASSWORD_RESET_TTL_SECONDS,
  readPasswordReset,
  readPasswordResetToken,
  setPasswordResetCookie,
} from "@/lib/auth/password-reset";
import { sendPasswordResetCodeEmail } from "@/lib/email/mailer";

const resendSchema = z.object({ token: z.string().min(1).optional() });

function errorResponse(code: string, message: string, status: number) {
  return NextResponse.json({ ok: false, error: { code, message } }, { status });
}

export async function POST(request: NextRequest) {
  const parsed = resendSchema.safeParse(
    await request.json().catch(() => ({})),
  );
  if (!parsed.success) {
    return errorResponse("VALIDATION_ERROR", "Invalid request", 422);
  }

  const pending = parsed.data.token
    ? readPasswordResetToken(parsed.data.token)
    : await readPasswordReset();
  if (!pending) {
    return errorResponse(
      "RESET_EXPIRED",
      "Your reset code expired. Enter your email again to get a new one.",
      400,
    );
  }

  const code = generateResetCode();
  const token = createPasswordResetToken({
    userId: pending.userId,
    email: pending.email,
    firstName: pending.firstName,
    codeHash: hashResetCode(pending.email, code),
  });

  try {
    await sendPasswordResetCodeEmail({
      to: pending.email,
      firstName: pending.firstName,
      code,
    });
  } catch (error) {
    console.error("[auth/forgot-password/resend]", error);
    return errorResponse(
      "INTERNAL_ERROR",
      "We couldn't send a new code. Please try again in a moment.",
      500,
    );
  }

  const isMobile = request.headers.get("x-client") === "mobile";
  const response = NextResponse.json({
    ok: true,
    data: {
      status: "code_sent",
      expiresInSeconds: PASSWORD_RESET_TTL_SECONDS,
      ...(isMobile ? { resetToken: token } : {}),
    },
  });
  setPasswordResetCookie(response, token);
  return response;
}
