import { NextResponse } from "next/server";

import {
  animalsService,
  authService,
  createCommunityPostSchema,
  isAppError,
  type Actor,
} from "@furescue/core";

import { readSession } from "@/lib/auth/session";

async function readActor(): Promise<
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

  const user = await authService.me(session.sub);
  return {
    actor: {
      userId: user.id,
      role: user.role,
      barangayId: user.barangayId,
    },
  };
}

function errorResponse(error: unknown, fallback: string) {
  if (isAppError(error)) {
    return NextResponse.json(
      { ok: false, error: { code: error.code, message: error.message } },
      { status: error.statusCode },
    );
  }
  console.error("[community/posts/:id]", error);
  return NextResponse.json(
    {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message:
          process.env.NODE_ENV === "production" || !(error instanceof Error)
            ? fallback
            : error.message,
      },
    },
    { status: 500 },
  );
}

/**
 * PUT /api/community/posts/:id - a resident edits their own adoption post.
 *
 * Edited posts return to `pending_review` before they are visible publicly.
 */
export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await readActor();
  if (auth.response) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = createCommunityPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message ?? "Check the animal details",
        },
      },
      { status: 400 },
    );
  }

  const { id } = await context.params;

  try {
    const animal = await animalsService.updateCommunityPost(
      id,
      {
        ...parsed.data,
        originType: "community_post",
        media: parsed.data.media?.map((item, index) => ({
          ...item,
          sortOrder: item.sortOrder ?? index,
        })),
      },
      auth.actor,
    );

    return NextResponse.json({ ok: true, data: animal });
  } catch (error) {
    return errorResponse(error, "Could not update the adoption post");
  }
}

/** DELETE /api/community/posts/:id - a resident removes their own post. */
export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await readActor();
  if (auth.response) return auth.response;

  const { id } = await context.params;

  try {
    await animalsService.deleteCommunityPost(id, auth.actor);
    return NextResponse.json({ ok: true, data: { id } });
  } catch (error) {
    return errorResponse(error, "Could not delete the adoption post");
  }
}
