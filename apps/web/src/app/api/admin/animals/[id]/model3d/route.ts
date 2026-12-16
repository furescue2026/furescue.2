import { NextResponse } from "next/server";

import { animalsService, isAppError } from "@furescue/core";

import { apiError, requireAdminActor, validationError } from "@/lib/admin/api";
import { rehostRemoteFile } from "@/lib/storage/model-upload";
import {
  createImageToModelTask,
  getTripoTask,
  isTripoConfigured,
} from "@/lib/tripo";

const READY_FOR_MODEL = new Set(["available", "adoption_pending"]);

function absoluteImageUrl(value: string, request: Request): string | null {
  try {
    const url = new URL(value, request.url);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/** POST /api/admin/animals/:id/model3d - start an image-to-3D job. */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminActor();
  if (auth.response) return auth.response;

  if (!isTripoConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "NOT_CONFIGURED",
          message: "3D generation is not set up yet. Add TRIPO_API_KEY to the environment.",
        },
      },
      { status: 503 },
    );
  }

  const { id } = await context.params;

  try {
    const animal = await animalsService.getById(id, auth.actor);

    // Community posts sit at `reported` until they are published from the
    // review queue, so allow them in as well as animals ready for adoption,
    // but only while the post is live on the feed.
    const isReadyCommunityPost =
      animal.originType === "community_post" &&
      animal.listingStatus === "published";
    if (
      !READY_FOR_MODEL.has(animal.lifecycleStatus) &&
      !isReadyCommunityPost
    ) {
      return validationError(
        "Only animals that are ready for adoption can be turned into a 3D model.",
      );
    }

    const body = (await request.json().catch(() => null)) as { photoUrl?: unknown } | null;
    const requestedPhoto = typeof body?.photoUrl === "string" ? body.photoUrl : null;

    const photoUrls = [
      animal.primaryPhotoUrl,
      ...animal.media.filter((item) => item.mediaType === "photo").map((item) => item.fileUrl),
    ].filter((value): value is string => Boolean(value));

    if (requestedPhoto && !photoUrls.includes(requestedPhoto)) {
      return validationError("Choose one of this animal's photos for the 3D model.");
    }

    const photo = requestedPhoto ?? photoUrls[0] ?? null;

    if (!photo) {
      return validationError("Add a photo of this animal before generating a 3D model.");
    }

    const imageUrl = absoluteImageUrl(photo, request);
    if (!imageUrl) {
      return validationError("This animal's photo is not a public URL the 3D service can read.");
    }

    const task = await createImageToModelTask(imageUrl);
    return NextResponse.json({
      ok: true,
      data: { taskId: task.taskId, status: task.status },
    });
  } catch (error) {
    // Surface Tripo's own message (e.g. "Invalid API key", "Insufficient
    // credits") instead of a generic failure so the admin knows what to fix.
    console.error("[animals:model3d] could not start generation", error);
    if (isAppError(error)) {
      return apiError(error, "Could not start 3D generation");
    }
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "GENERATION_FAILED",
          message:
            error instanceof Error
              ? error.message
              : "Could not start 3D generation",
        },
      },
      { status: 502 },
    );
  }
}

/**
 * GET /api/admin/animals/:id/model3d?taskId=... - check a job and save the
 * finished model on the animal. The route stays read-only until the job ends.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminActor();
  if (auth.response) return auth.response;

  const taskId = new URL(request.url).searchParams.get("taskId");
  if (!taskId) return validationError("Missing the 3D task identifier.");

  const { id } = await context.params;

  try {
    const task = await getTripoTask(taskId);

    if (task.status === "success" && task.modelUrl) {
      const origin = new URL(request.url).origin;

      // Tripo's CDN links are signed and expire, so the model only counts as
      // generated once it is stored in our own bucket. Never persist the
      // expiring remote URL.
      let modelUrl: string;
      let thumbnailUrl = task.thumbnailUrl;

      try {
        modelUrl = await rehostRemoteFile(
          task.modelUrl,
          "animal-models",
          "glb",
          origin,
        );
      } catch (error) {
        console.error("[animals:model3d] could not store model", error);
        return NextResponse.json(
          {
            ok: false,
            error: {
              code: "MODEL_NOT_STORED",
              message:
                "The model was generated but could not be saved. Generate it again.",
            },
          },
          { status: 502 },
        );
      }

      if (thumbnailUrl) {
        try {
          thumbnailUrl = await rehostRemoteFile(
            thumbnailUrl,
            "animal-models",
            "jpg",
            origin,
          );
        } catch (error) {
          console.error("[animals:model3d] could not store thumbnail", error);
        }
      }

      if (modelUrl.length > 2048) {
        return apiError(
          new Error("The generated model URL is too long to store."),
          "Could not save the 3D model",
        );
      }

      await animalsService.update(
        id,
        {
          model3dUrl: modelUrl,
          ...(thumbnailUrl && thumbnailUrl.length <= 2048
            ? { model3dThumbnailUrl: thumbnailUrl }
            : {}),
        },
        auth.actor,
      );

      return NextResponse.json({
        ok: true,
        data: {
          status: task.status,
          progress: task.progress,
          modelUrl,
          thumbnailUrl,
          saved: true,
        },
      });
    }

    return NextResponse.json({
      ok: true,
      data: {
        status: task.status,
        progress: task.progress,
        modelUrl: null,
        thumbnailUrl: null,
        saved: false,
      },
    });
  } catch (error) {
    console.error("[animals:model3d] could not check generation", error);
    if (isAppError(error)) {
      return apiError(error, "Could not check 3D generation");
    }
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "GENERATION_CHECK_FAILED",
          message:
            error instanceof Error
              ? error.message
              : "Could not check 3D generation",
        },
      },
      { status: 502 },
    );
  }
}
