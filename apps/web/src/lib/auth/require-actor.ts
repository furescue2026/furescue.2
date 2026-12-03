import { NextResponse } from "next/server";

import { authService, type Actor } from "@furescue/core";

import { readSession } from "./session";

/** Resolves any signed-in account (resident, rescuer, or admin) into an actor. */
export async function requireSessionActor(): Promise<
  { actor: Actor; response?: never } | { actor?: never; response: NextResponse }
> {
  const session = await readSession();
  if (!session) {
    return {
      response: NextResponse.json(
        { ok: false, error: { code: "UNAUTHORIZED", message: "Sign in required" } },
        { status: 401 },
      ),
    };
  }

  try {
    const user = await authService.me(session.sub);
    return {
      actor: {
        userId: user.id,
        role: user.role,
        barangayId: user.barangayId,
      },
    };
  } catch {
    return {
      response: NextResponse.json(
        { ok: false, error: { code: "UNAUTHORIZED", message: "Sign in required" } },
        { status: 401 },
      ),
    };
  }
}
