import { NextResponse } from "next/server";

import { apiError, requireAdminActor, validationError } from "@/lib/admin/api";
import { storeFile } from "@/lib/storage/image-upload";

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
  "video/mp4": "mp4",
  "video/webm": "webm",
};

const MAX_BYTES = 50 * 1024 * 1024;

/** Stores a course thumbnail or lesson file and returns its public URL. */
export async function POST(request: Request) {
  const auth = await requireAdminActor();
  if (auth.response) return auth.response;

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return validationError("Choose a file to upload");

  const extension = ALLOWED_TYPES[file.type];
  if (!extension) {
    return validationError("Use a JPG, PNG, WebP, PDF, MP4, or WebM file");
  }
  if (file.size === 0) return validationError("The selected file is empty");
  if (file.size > MAX_BYTES) return validationError("Files must be 50 MB or smaller");

  try {
    const url = await storeFile(
      file,
      "learning",
      extension,
      new URL(request.url).origin,
    );
    return NextResponse.json({ ok: true, data: { url } });
  } catch (error) {
    console.error("[admin/learning/upload]", error);
    return apiError(error, "Could not save the file");
  }
}
