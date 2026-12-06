import { NextResponse } from "next/server";

import { animalsService } from "@furescue/core";

import { apiError, requireAdminActor, validationError } from "@/lib/admin/api";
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

    if (!READY_FOR_MODEL.has(animal.lifecycleStatus)) {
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
    return apiError(error, "Could not start 3D generation");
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
      if (task.modelUrl.length > 2048) {
        return apiError(
          new Error("The generated model URL is too long to store."),
          "Could not save the 3D model",
        );
      }

      await animalsService.update(
        id,
        {
          model3dUrl: task.modelUrl,
          ...(task.thumbnailUrl && task.thumbnailUrl.length <= 2048
            ? { model3dThumbnailUrl: task.thumbnailUrl }
            : {}),
        },
        auth.actor,
      );

      return NextResponse.json({
        ok: true,
        data: {
          status: task.status,
          progress: task.progress,
          modelUrl: task.modelUrl,
          thumbnailUrl: task.thumbnailUrl,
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
    return apiError(error, "Could not check 3D generation");
  }
}
