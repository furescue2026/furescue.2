import { NextResponse } from "next/server";

import { readSession } from "@/lib/auth/session";
import {
  isVideoType,
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
  mediaExtension,
  storeImage,
} from "@/lib/storage/image-upload";

function error(message: string, status: number) {
  return NextResponse.json(
    { ok: false, error: { code: "VALIDATION_ERROR", message } },
    { status },
  );
}

/** Stores one uploaded photo or video for any signed-in user. */
export async function POST(request: Request) {
  const session = await readSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, error: { code: "UNAUTHORIZED", message: "Sign in required" } },
      { status: 401 },
    );
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return error("Choose an image or video to upload", 400);

  const extension = mediaExtension(file.type);
  if (!extension) {
    return error(
      "Only JPG, PNG, WebP images or MP4, WebM, MOV videos are supported",
      400,
    );
  }
  if (file.size === 0) return error("The selected file is empty", 400);

  const video = isVideoType(file.type);
  const limit = video ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if (file.size > limit) {
    return error(
      video ? "Videos must be 50 MB or smaller" : "Images must be 5 MB or smaller",
      400,
    );
  }

  try {
    const url = await storeImage(
      file,
      "community",
      extension,
      new URL(request.url).origin,
    );
    return NextResponse.json({ ok: true, data: { url } });
  } catch (cause) {
    console.error("[community/uploads]", cause);
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "UPLOAD_FAILED",
          message:
            cause instanceof Error
              ? `Could not save the image: ${cause.message}`
              : "Could not save the image",
        },
      },
      { status: 500 },
    );
  }
}
