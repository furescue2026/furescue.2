import { NextResponse } from "next/server";

import { authService, isAppError, messagingService, type Actor } from "@furescue/core";

import { readSession } from "@/lib/auth/session";

/**
 * POST /api/presence/heartbeat - records that the signed-in person is active.
 * Clients call this periodically so chats can show an accurate online status.
 */
export async function POST() {
  const session = await readSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, error: { code: "UNAUTHORIZED", message: "Sign in required" } },
      { status: 401 },
    );
  }

  try {
    const user = await authService.me(session.sub);
    const actor: Actor = {
      userId: user.id,
      role: user.role,
      barangayId: user.barangayId,
    };
    const data = await messagingService.heartbeat(actor);
    return NextResponse.json({ ok: true, data });
  } catch (error) {
    if (isAppError(error)) {
      return NextResponse.json(
        { ok: false, error: { code: error.code, message: error.message } },
        { status: error.statusCode },
      );
    }
    console.error("[presence/heartbeat]", error);
    return NextResponse.json(
      { ok: false, error: { code: "INTERNAL_ERROR", message: "Could not update presence" } },
      { status: 500 },
    );
  }
}
