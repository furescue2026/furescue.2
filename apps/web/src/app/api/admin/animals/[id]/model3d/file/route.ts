import { NextResponse } from "next/server";

import { animalsService } from "@furescue/core";

import { apiError, requireAdminActor, validationError } from "@/lib/admin/api";

/**
 * GET /api/admin/animals/:id/model3d/file - streams the generated `.glb` from
 * the same origin as the admin app. Tripo's CDN link is signed and does not
 * allow cross-origin reads, so the browser fetches it here instead.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminActor();
  if (auth.response) return auth.response;

  const { id } = await context.params;

  try {
    const animal = await animalsService.getById(id, auth.actor);
    if (!animal.model3dUrl) {
      return validationError("This animal does not have a 3D model yet.");
    }

    const upstream = await fetch(animal.model3dUrl, { cache: "no-store" });

    if (!upstream.ok || !upstream.body) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "MODEL_UNAVAILABLE",
            message: "The 3D model link has expired. Generate the model again.",
          },
        },
        { status: 502 },
      );
    }

    const headers = new Headers({
      "Content-Type": "model/gltf-binary",
      "Cache-Control": "private, max-age=3600",
    });
    const length = upstream.headers.get("content-length");
    if (length) headers.set("Content-Length", length);

    return new Response(upstream.body, { headers });
  } catch (error) {
    return apiError(error, "Could not load the 3D model");
  }
}
