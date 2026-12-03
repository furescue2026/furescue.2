import { NextResponse } from "next/server";

import { apiError, requireAdminActor, validationError } from "@/lib/admin/api";
import {
  imageExtension,
  MAX_IMAGE_BYTES,
  storeImage,
} from "@/lib/storage/image-upload";

/** Stores a single animal photo and returns its public URL. */
export async function POST(request: Request) {
  const auth = await requireAdminActor();
  if (auth.response) return auth.response;

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return validationError("Choose an image to upload");

  const extension = imageExtension(file.type);
  if (!extension) return validationError("Only JPG, PNG, or WebP images are supported");
  if (file.size === 0) return validationError("The selected image is empty");
  if (file.size > MAX_IMAGE_BYTES) return validationError("Images must be 5 MB or smaller");

  try {
    const url = await storeImage(
      file,
      "animals",
      extension,
      new URL(request.url).origin,
    );
    return NextResponse.json({ ok: true, data: { url } });
  } catch (error) {
    console.error("[admin/animals/upload]", error);
    return apiError(error, "Could not save the image");
  }
}
