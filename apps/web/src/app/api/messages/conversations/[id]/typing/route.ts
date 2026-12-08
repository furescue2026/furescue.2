import { NextResponse } from "next/server";

import { authService, isAppError, messagingService, type Actor } from "@furescue/core";

import { readSession } from "@/lib/auth/session";
import { broadcastAdminChange } from "@/lib/admin/realtime-broadcast";

/** POST /api/messages/conversations/:id/typing - mark the composer as active. */
export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await readSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, error: { code: "UNAUTHORIZED", message: "Sign in required" } },
      { status: 401 },
    );
  }
  if (session.role !== "rescuer" && session.role !== "community_user") {
    return NextResponse.json(
      { ok: false, error: { code: "FORBIDDEN", message: "Account not allowed to chat" } },
      { status: 403 },
    );
  }

  const { id } = await context.params;

  try {
    const user = await authService.me(session.sub);
    const actor: Actor = {
      userId: user.id,
      role: user.role,
      barangayId: user.barangayId,
    };
    await messagingService.setTyping(id, actor);
    // The sender's own chat ignores this; the other open chat refreshes.
    void broadcastAdminChange("typing", "admin-realtime", {
      conversationId: id,
    });
    return NextResponse.json({ ok: true, data: { id } });
  } catch (error) {
    if (isAppError(error)) {
      return NextResponse.json(
        { ok: false, error: { code: error.code, message: error.message } },
        { status: error.statusCode },
      );
    }
    console.error("[messages/conversations/:id/typing]", error);
    return NextResponse.json(
      { ok: false, error: { code: "INTERNAL_ERROR", message: "Could not update typing" } },
      { status: 500 },
    );
  }
}
