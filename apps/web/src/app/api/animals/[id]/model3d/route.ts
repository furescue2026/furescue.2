import { NextResponse } from "next/server";

import { animalsService, isAppError } from "@furescue/core";

/**
 * GET /api/animals/:id/model3d - streams a published animal's `.glb`.
 *
 * The mobile app's WebView loads `<model-viewer>` from an `about:blank` page,
 * so it cannot send cookies or read Tripo's cross-origin signed URL. This
 * public proxy (published animals only) serves the file same-origin with CORS
 * enabled so the resident viewer works.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;

  try {
    const animal = await animalsService.getById(id);
    if (!animal.model3dUrl) {
      return NextResponse.json(
        {
          ok: false,
          error: { code: "NOT_FOUND", message: "This animal does not have a 3D model." },
        },
        { status: 404 },
      );
    }

    // Forward range requests so the WebView can cache and resume the large
    // `.glb` instead of re-downloading all of it.
    const range = request.headers.get("range");
    const upstream = await fetch(animal.model3dUrl, {
      cache: "no-store",
      headers: range ? { Range: range } : undefined,
    });

    if (!upstream.ok || !upstream.body) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "MODEL_UNAVAILABLE",
            message: "The 3D model link has expired.",
          },
        },
        { status: 502 },
      );
    }

    const headers = new Headers({
      "Content-Type": "model/gltf-binary",
      "Cache-Control": "public, max-age=86400",
      "Accept-Ranges": "bytes",
      "Access-Control-Allow-Origin": "*",
    });
    const length = upstream.headers.get("content-length");
    if (length) headers.set("Content-Length", length);
    const contentRange = upstream.headers.get("content-range");
    if (contentRange) headers.set("Content-Range", contentRange);

    return new Response(upstream.body, {
      status: upstream.status === 206 ? 206 : 200,
      headers,
    });
  } catch (error) {
    if (isAppError(error)) {
      return NextResponse.json(
        { ok: false, error: { code: error.code, message: error.message } },
        { status: error.statusCode },
      );
    }
    console.error("[animals:model3d]", error);
    return NextResponse.json(
      {
        ok: false,
        error: { code: "INTERNAL_ERROR", message: "Could not load the 3D model" },
      },
      { status: 500 },
    );
  }
}
