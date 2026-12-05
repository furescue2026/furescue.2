import { NextResponse, type NextRequest } from "next/server";

import { authService, forgotPasswordSchema, isAppError } from "@furescue/core";

import {
  createPasswordResetToken,
  generateResetCode,
  hashResetCode,
  PASSWORD_RESET_TTL_SECONDS,
  setPasswordResetCookie,
} from "@/lib/auth/password-reset";
import { sendPasswordResetCodeEmail } from "@/lib/email/mailer";

function errorResponse(code: string, message: string, status: number) {
  return NextResponse.json({ ok: false, error: { code, message } }, { status });
}

export async function POST(request: NextRequest) {
  const parsed = forgotPasswordSchema.safeParse(
    await request.json().catch(() => ({})),
  );
  if (!parsed.success) {
    return errorResponse(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Enter a valid email address",
      422,
    );
  }

  const isMobile = request.headers.get("x-client") === "mobile";

  try {
    const target = await authService.findPasswordResetTarget(parsed.data.email);
    // Always answer the same way so the endpoint can't be used to discover
    // which emails have an account.
    const data = {
      status: "code_sent",
      expiresInSeconds: PASSWORD_RESET_TTL_SECONDS,
    };

    if (!target) {
      return NextResponse.json({ ok: true, data });
    }

    const code = generateResetCode();
    const token = createPasswordResetToken({
      userId: target.id,
      email: target.email,
      firstName: target.firstName,
      codeHash: hashResetCode(target.email, code),
    });

    await sendPasswordResetCodeEmail({
      to: target.email,
      firstName: target.firstName,
      code,
    });

    const response = NextResponse.json({
      ok: true,
      data: {
        ...data,
        // Mobile has no cookie jar, so it carries this opaque token itself.
        ...(isMobile ? { resetToken: token } : {}),
      },
    });
    setPasswordResetCookie(response, token);
    return response;
  } catch (error) {
    if (isAppError(error)) {
      return errorResponse(error.code, error.message, error.statusCode);
    }
    console.error("[auth/forgot-password]", error);
    return errorResponse(
      "INTERNAL_ERROR",
      "We couldn't send the reset code. Check the email server settings and try again.",
      500,
    );
  }
}
