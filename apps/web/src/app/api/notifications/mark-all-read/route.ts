import { NextResponse } from "next/server";

import { messagingService } from "@furescue/core";

import { apiError } from "@/lib/admin/api";
import { requireSessionActor } from "@/lib/auth/require-actor";

/** POST /api/notifications/mark-all-read - clear the signed-in user's unread badge. */
export async function POST() {
  const auth = await requireSessionActor();
  if (auth.response) return auth.response;

  try {
    const result = await messagingService.markAllNotificationsRead(auth.actor);
    return NextResponse.json({ ok: true, data: result });
  } catch (error) {
    return apiError(error, "Could not update your notifications");
  }
}
