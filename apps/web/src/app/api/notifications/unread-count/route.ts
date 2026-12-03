import { NextResponse } from "next/server";

import { messagingService } from "@furescue/core";

import { apiError } from "@/lib/admin/api";
import { requireSessionActor } from "@/lib/auth/require-actor";

/** GET /api/notifications/unread-count - live unread badge for any signed-in user. */
export async function GET() {
  const auth = await requireSessionActor();
  if (auth.response) return auth.response;

  try {
    const counts = await messagingService.getNotificationCounts(auth.actor);
    return NextResponse.json({ ok: true, data: { unread: counts.unread } });
  } catch (error) {
    return apiError(error, "Could not load your unread count");
  }
}
