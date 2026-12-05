import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import {
  createSignupVerificationToken,
  generateVerificationCode,
  hashVerificationCode,
  readSignupVerification,
  readSignupVerificationToken,
  setSignupVerificationCookie,
  VERIFICATION_CODE_TTL_SECONDS,
} from "@/lib/auth/email-verification";
import { sendVerificationCodeEmail } from "@/lib/email/mailer";

const resendSchema = z.object({ token: z.string().min(1).optional() });

function errorResponse(code: string, message: string, status: number) {
  return NextResponse.json({ ok: false, error: { code, message } }, { status });
}

export async function POST(request: NextRequest) {
  const parsed = resendSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return errorResponse("VALIDATION_ERROR", "Invalid request", 422);
  }

  const pending = parsed.data.token
    ? readSignupVerificationToken(parsed.data.token)
    : await readSignupVerification();
  if (!pending) {
    return errorResponse(
      "VERIFICATION_EXPIRED",
      "Your verification session expired. Please sign up again to get a new code.",
      400,
    );
  }

  const code = generateVerificationCode();
  const token = createSignupVerificationToken({
    email: pending.email,
    firstName: pending.firstName,
    middleName: pending.middleName,
    lastName: pending.lastName,
    phoneNumber: pending.phoneNumber,
    barangayId: pending.barangayId,
    role: pending.role,
    passwordHash: pending.passwordHash,
    codeHash: hashVerificationCode(pending.email, code),
  });

  try {
    await sendVerificationCodeEmail({
      to: pending.email,
      firstName: pending.firstName,
      code,
    });
  } catch (error) {
    console.error("[auth/signup/resend]", error);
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
      status: "verification_required",
      email: pending.email,
      expiresInSeconds: VERIFICATION_CODE_TTL_SECONDS,
      ...(isMobile ? { verificationToken: token } : {}),
    },
  });
  setSignupVerificationCookie(response, token);
  return response;
}
