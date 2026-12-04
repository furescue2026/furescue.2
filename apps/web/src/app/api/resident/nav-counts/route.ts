import { NextResponse } from "next/server";

import { messagingService } from "@furescue/core";

import { apiError, validationError } from "@/lib/admin/api";
import { requireSessionActor } from "@/lib/auth/require-actor";

const SEEN_HREFS = ["/messages", "/reports", "/applications"] as const;
type SeenHref = (typeof SEEN_HREFS)[number];

function isSeenHref(value: unknown): value is SeenHref {
  return SEEN_HREFS.includes(value as SeenHref);
}

/** GET /api/resident/nav-counts - live "new activity" badges for residents. */
export async function GET() {
  const auth = await requireSessionActor();
  if (auth.response) return auth.response;

  try {
    const counts = await messagingService.getResidentNavCounts(auth.actor);

    return NextResponse.json({
      ok: true,
      data: {
        counts: {
          "/messages": counts.messages,
          "/reports": counts.reports,
          "/applications": counts.applications,
        },
      },
    });
  } catch (error) {
    return apiError(error, "Could not load your navigation counts");
  }
}

/** POST /api/resident/nav-counts - mark a page's new activity as seen. */
export async function POST(request: Request) {
  const auth = await requireSessionActor();
  if (auth.response) return auth.response;

  const body = (await request.json().catch(() => null)) as
    | { href?: unknown }
    | null;

  if (!isSeenHref(body?.href)) {
    return validationError("Unknown navigation page");
  }

  try {
    await messagingService.markResidentNavSeen(body.href, auth.actor);
    return NextResponse.json({ ok: true, data: { href: body.href } });
  } catch (error) {
    return apiError(error, "Could not clear your navigation badge");
  }
}
