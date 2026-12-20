import { NextResponse } from "next/server";

import { changePasswordSchema, authService, isAppError } from "@furescue/core";

import { readSession } from "@/lib/auth/session";

/** POST /api/auth/password - change the signed-in user's own password. */
export async function POST(request: Request) {
  const session = await readSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, error: { code: "UNAUTHORIZED", message: "Sign in to continue" } },
      { status: 401 },
    );
  }

  const parsed = changePasswordSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message:
            parsed.error.issues[0]?.message ?? "Check the password fields.",
        },
      },
      { status: 422 },
    );
  }

  try {
    await authService.changePassword(
      session.sub,
      parsed.data.currentPassword,
      parsed.data.newPassword,
    );
    return NextResponse.json({ ok: true, data: { changed: true } });
  } catch (error) {
    if (isAppError(error)) {
      return NextResponse.json(
        { ok: false, error: { code: error.code, message: error.message } },
        { status: error.statusCode },
      );
    }
    console.error("[auth/password]", error);
    return NextResponse.json(
      { ok: false, error: { code: "INTERNAL_ERROR", message: "Could not change the password." } },
      { status: 500 },
    );
  }
}
