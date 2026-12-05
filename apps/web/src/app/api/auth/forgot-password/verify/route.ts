import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import {
  readPasswordReset,
  readPasswordResetToken,
  resetCodeMatches,
} from "@/lib/auth/password-reset";

const verifySchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit code from your email"),
  token: z.string().min(1).optional(),
});

function errorResponse(code: string, message: string, status: number) {
  return NextResponse.json({ ok: false, error: { code, message } }, { status });
}

/** Confirms the emailed code without changing the password yet. */
export async function POST(request: NextRequest) {
  const parsed = verifySchema.safeParse(
    await request.json().catch(() => ({})),
  );
  if (!parsed.success) {
    return errorResponse(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Enter the 6-digit code from your email",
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

  return NextResponse.json({ ok: true, data: { status: "code_verified" } });
}
