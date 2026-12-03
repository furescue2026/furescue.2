import { NextResponse } from "next/server";

import {
  notificationsService,
  registerDeviceTokenSchema,
  unregisterDeviceTokenSchema,
} from "@furescue/core";

import { apiError } from "@/lib/admin/api";
import { requireSessionActor } from "@/lib/auth/require-actor";

function invalid(message: string) {
  return NextResponse.json(
    { ok: false, error: { code: "VALIDATION", message } },
    { status: 422 },
  );
}

/** POST /api/notifications/device-tokens - register this device for push. */
export async function POST(request: Request) {
  const auth = await requireSessionActor();
  if (auth.response) return auth.response;

  const parsed = registerDeviceTokenSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) return invalid("Invalid device token");

  try {
    const token = await notificationsService.registerDeviceToken(
      auth.actor.userId,
      parsed.data,
    );
    return NextResponse.json({ ok: true, data: { id: token.id } });
  } catch (error) {
    return apiError(error, "Could not register this device");
  }
}

/** DELETE /api/notifications/device-tokens - stop pushing to this device. */
export async function DELETE(request: Request) {
  const auth = await requireSessionActor();
  if (auth.response) return auth.response;

  const parsed = unregisterDeviceTokenSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) return invalid("Invalid device token");

  try {
    const result = await notificationsService.unregisterDeviceToken(
      auth.actor.userId,
      parsed.data.expoPushToken,
    );
    return NextResponse.json({ ok: true, data: { removed: result.count } });
  } catch (error) {
    return apiError(error, "Could not unregister this device");
  }
}
