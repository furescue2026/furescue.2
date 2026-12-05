import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { authService, hashPassword, isAppError, registerSchema } from "@furescue/core";

import {
  createSignupVerificationToken,
  generateVerificationCode,
  hashVerificationCode,
  setSignupVerificationCookie,
  VERIFICATION_CODE_TTL_SECONDS,
} from "@/lib/auth/email-verification";
import { setSessionCookie } from "@/lib/auth/session";
import { sendVerificationCodeEmail } from "@/lib/email/mailer";

const signupSchema = registerSchema.extend({
  role: z.enum(["community_user", "rescuer"]).default("community_user"),
});

function errorResponse(code: string, message: string, status: number) {
  return NextResponse.json({ ok: false, error: { code, message } }, { status });
}

export async function POST(request: NextRequest) {
  const parsed = signupSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message ?? "Invalid details",
          details: parsed.error.flatten().fieldErrors,
        },
      },
      { status: 422 },
    );
  }

  const input = parsed.data;
  const isMobile = request.headers.get("x-client") === "mobile";

  try {
    if (await authService.isEmailTaken(input.email)) {
      return errorResponse(
        "CONFLICT",
        "An account with this email already exists",
        409,
      );
    }

    const code = generateVerificationCode();
    const passwordHash = await hashPassword(input.password);
    const token = createSignupVerificationToken({
      email: input.email,
      firstName: input.firstName,
      middleName: input.middleName,
      lastName: input.lastName,
      phoneNumber: input.phoneNumber,
      barangayId: input.barangayId,
      role: input.role,
      passwordHash,
      codeHash: hashVerificationCode(input.email, code),
    });

    await sendVerificationCodeEmail({
      to: input.email,
      firstName: input.firstName,
      code,
    });

    const response = NextResponse.json({
      ok: true,
      data: {
        status: "verification_required",
        email: input.email,
        expiresInSeconds: VERIFICATION_CODE_TTL_SECONDS,
        // Mobile has no cookie jar, so it carries this opaque token itself.
        ...(isMobile ? { verificationToken: token } : {}),
      },
    });
    setSignupVerificationCookie(response, token);
    return response;
  } catch (error) {
    if (isAppError(error)) {
      return errorResponse(error.code, error.message, error.statusCode);
    }
    console.error("[auth/signup]", error);
    return errorResponse(
      "INTERNAL_ERROR",
      "We couldn't send the verification code. Check the email server settings and try again.",
      500,
    );
  }
}
