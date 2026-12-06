import type { Animal, AnimalsPage } from "@/domain/animals";
import type { SessionStorage } from "@/domain/ports";

import type { AnimalsDataSource } from "./animals";
import { webUrl } from "./config";
import { requestJson } from "./http";

/** Turns stored media paths into URLs the phone can load. */
function absoluteUrl(url: string | null): string | null {
  if (!url) return null;
  return url.startsWith("/") ? webUrl(url) : url;
}

/** Uses the Supabase CDN for re-hosted models, the API proxy for old links. */
function modelUrl(animal: Animal): string | null {
  if (!animal.model3dUrl) return null;
  if (animal.model3dUrl.includes("/storage/v1/object/public/")) {
    return animal.model3dUrl;
  }
  return webUrl(`/api/animals/${animal.id}/model3d`);
}

function normalize(animal: Animal): Animal {
  return {
    ...animal,
    primaryPhotoUrl: absoluteUrl(animal.primaryPhotoUrl),
    model3dUrl: modelUrl(animal),
    // Expired Tripo thumbnails would leave the viewer blank while loading.
    model3dThumbnailUrl: animal.model3dThumbnailUrl?.includes(
      "/storage/v1/object/public/",
    )
      ? animal.model3dThumbnailUrl
      : absoluteUrl(animal.primaryPhotoUrl),
    media: animal.media.map((item) => ({
      ...item,
      fileUrl: absoluteUrl(item.fileUrl) ?? item.fileUrl,
    })),
  };
}

/** HTTP implementation of the read-only animals port. */
export class HttpAnimalsGateway implements AnimalsDataSource {
  constructor(private readonly session: SessionStorage) {}

  async loadAnimals(): Promise<Animal[]> {
    const token = (await this.session.read())?.token;

    const page = await requestJson<AnimalsPage>("/api/animals?pageSize=100", {
      token,
      networkMessage: "Can't reach FuRescue. Check your connection.",
      fallbackMessage: "We couldn't load the animals.",
    });

    return page.items.map(normalize);
  }
}
