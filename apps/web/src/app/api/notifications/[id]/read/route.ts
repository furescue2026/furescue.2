import { NextResponse } from "next/server";

import { messagingService } from "@furescue/core";

import { apiError } from "@/lib/admin/api";
import { requireSessionActor } from "@/lib/auth/require-actor";

/** POST /api/notifications/:id/read - mark one of the signed-in user's notifications. */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSessionActor();
  if (auth.response) return auth.response;

  const body = (await request.json().catch(() => null)) as { isRead?: boolean } | null;
  const { id } = await context.params;

  try {
    const result = await messagingService.markNotificationRead(
      id,
      body?.isRead ?? true,
      auth.actor,
    );
    return NextResponse.json({ ok: true, data: result });
  } catch (error) {
    return apiError(error, "Could not update this notification");
  }
}
