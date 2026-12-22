import { NextResponse } from "next/server";

import { rescuesService } from "@furescue/core";

import { apiError, validationError } from "@/lib/admin/api";
import { requireSessionActor } from "@/lib/auth/require-actor";

export async function POST(request: Request) {
  const auth = await requireSessionActor();
  if (auth.response) return auth.response;
  if (auth.actor.role !== "rescuer") {
    return NextResponse.json(
      { ok: false, error: { code: "FORBIDDEN", message: "Rescuer access required" } },
      { status: 403 },
    );
  }

  const body = (await request.json().catch(() => null)) as
    | { from?: string; to?: string }
    | null;
  if (!body) return validationError("A report payload is required");

  const from = body.from ? new Date(body.from) : null;
  const to = body.to ? new Date(body.to) : null;
  if (!from || !to || Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
    return validationError("A valid date range is required");
  }
  if (from > to) {
    return validationError("The start date must come before the end date");
  }

  try {
    const report = await rescuesService.createAnalyticsReport(
      { from, to },
      auth.actor,
    );
    return NextResponse.json({ ok: true, data: report }, { status: 201 });
  } catch (error) {
    return apiError(error, "Could not generate this report");
  }
}
