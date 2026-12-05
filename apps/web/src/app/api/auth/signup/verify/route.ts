import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { authService, isAppError } from "@furescue/core";

import {
  clearSignupVerificationCookie,
  codeMatches,
  readSignupVerification,
  readSignupVerificationToken,
} from "@/lib/auth/email-verification";
import { setSessionCookie } from "@/lib/auth/session";

const verifySchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit code from your email"),
  // Mobile carries the opaque pending-signup token; the web uses its cookie.
  token: z.string().min(1).optional(),
});

function errorResponse(code: string, message: string, status: number) {
  return NextResponse.json({ ok: false, error: { code, message } }, { status });
}

export async function POST(request: NextRequest) {
  const parsed = verifySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return errorResponse(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Enter the 6-digit code from your email",
      422,
    );
  }

  const pending = parsed.data.token
    ? readSignupVerificationToken(parsed.data.token)
    : await readSignupVerification();
  if (!pending) {
    return errorResponse(
      "VERIFICATION_EXPIRED",
      "Your verification code expired. Please sign up again to get a new code.",
      400,
    );
  }

  if (!codeMatches(pending.codeHash, pending.email, parsed.data.code)) {
    return errorResponse("INVALID_CODE", "That code isn't correct. Check your email and try again.", 400);
  }

  try {
    const result = await authService.registerVerified(
      {
        email: pending.email,
        firstName: pending.firstName,
        middleName: pending.middleName,
        lastName: pending.lastName,
        phoneNumber: pending.phoneNumber,
        barangayId: pending.barangayId,
        role: pending.role,
      },
      pending.passwordHash,
    );

    const isMobile = request.headers.get("x-client") === "mobile";
    const response =
      result.status === "pending" || !result.session
        ? NextResponse.json({
            ok: true,
            data: { status: "pending", user: result.user },
          })
        : NextResponse.json({
            ok: true,
            data: {
              status: "active",
              user: result.user,
              ...(isMobile
                ? { token: result.session.token, expiresIn: result.session.expiresIn }
                : {}),
            },
          });

    if (result.status === "active" && result.session) {
      setSessionCookie(response, result.session.token);
    }
    clearSignupVerificationCookie(response);
    return response;
  } catch (error) {
    if (isAppError(error)) {
      const response = errorResponse(error.code, error.message, error.statusCode);
      if (error.code === "CONFLICT") clearSignupVerificationCookie(response);
      return response;
    }
    console.error("[auth/signup/verify]", error);
    return errorResponse(
      "INTERNAL_ERROR",
      "Something went wrong while creating your account. Please try again.",
      500,
    );
  }
}
