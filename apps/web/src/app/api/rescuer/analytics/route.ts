import { NextResponse } from "next/server";

import { rescuesService, type RescuerAnalyticsRange } from "@furescue/core";

import { apiError } from "@/lib/admin/api";
import { requireSessionActor } from "@/lib/auth/require-actor";

const RANGES: RescuerAnalyticsRange[] = ["7d", "30d", "90d", "12m", "all"];

function parseRange(value: string | null): RescuerAnalyticsRange {
  return RANGES.includes(value as RescuerAnalyticsRange)
    ? (value as RescuerAnalyticsRange)
    : "30d";
}

function parseDate(value: string | null): string | undefined {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined;
}

export async function GET(request: Request) {
  const auth = await requireSessionActor();
  if (auth.response) return auth.response;
  if (auth.actor.role !== "rescuer") {
    return NextResponse.json(
      { ok: false, error: { code: "FORBIDDEN", message: "Rescuer access required" } },
      { status: 403 },
    );
  }

  const params = new URL(request.url).searchParams;
  try {
    const data = await rescuesService.rescuerAnalytics(auth.actor, {
      range: parseRange(params.get("range")),
      from: parseDate(params.get("from")),
      to: parseDate(params.get("to")),
    });
    return NextResponse.json({ ok: true, data });
  } catch (error) {
    return apiError(error, "Could not load your analytics");
  }
}
