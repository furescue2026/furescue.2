import type {
  AdoptableAnimal,
  AdoptionApplicationInput,
  AdoptionIdUpload,
  CreatedAdoptionApplication,
} from "@/domain/adoption-applications";
import type { AdoptionRequest, AdoptionsPage } from "@/domain/adoptions";
import type { SessionStorage } from "@/domain/ports";

import type { AdoptionApplicationDataSource } from "./adoption-applications";
import type { CommunityDataSource } from "./community";
import { webUrl } from "./config";
import { requestJson } from "./http";

function absoluteUrl(url: string | null): string | null {
  if (!url) return null;
  return url.startsWith("/") ? webUrl(url) : url;
}

/**
 * Models we re-hosted live in public Supabase storage, which serves them from
 * its CDN with far less latency than our proxy. Older Tripo links (signed and
 * cross-origin) still go through the API proxy.
 */
function modelUrl(animal: AdoptableAnimal): string | null {
  if (!animal.model3dUrl) return null;
  if (animal.model3dUrl.includes("/storage/v1/object/public/")) {
    return animal.model3dUrl;
  }
  return webUrl(`/api/animals/${animal.id}/model3d`);
}

function normalize(animal: AdoptableAnimal): AdoptableAnimal {
  return {
    ...animal,
    primaryPhotoUrl: absoluteUrl(animal.primaryPhotoUrl),
    model3dUrl: modelUrl(animal),
    // Expired Tripo thumbnails would leave the viewer blank while the model
    // streams; fall back to the animal photo so something shows immediately.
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

function normalizeApplication(request: AdoptionRequest): AdoptionRequest {
  return {
    ...request,
    homePhotoUrl: absoluteUrl(request.homePhotoUrl),
    animal: {
      ...request.animal,
      primaryPhotoUrl: absoluteUrl(request.animal.primaryPhotoUrl),
      media: request.animal.media.map((item) => ({
        ...item,
        fileUrl: absoluteUrl(item.fileUrl) ?? item.fileUrl,
      })),
    },
  };
}

/** HTTP implementation of the resident adoption port. */
export class HttpAdoptionApplicationsGateway
  implements AdoptionApplicationDataSource
{
  constructor(
    private readonly session: SessionStorage,
    private readonly uploads: CommunityDataSource,
  ) {}

  async loadAvailableAnimals(): Promise<AdoptableAnimal[]> {
    const token = (await this.session.read())?.token;

    const payload = await requestJson<{ animals: AdoptableAnimal[] }>(
      "/api/adoptions/available",
      {
        token,
        networkMessage: "Can't load the adoption animals. Check your connection.",
        fallbackMessage: "We couldn't load the adoption animals.",
      },
    );

    return payload.animals.map(normalize);
  }

  async loadMyApplications(): Promise<AdoptionRequest[]> {
    const token = (await this.session.read())?.token;

    const page = await requestJson<AdoptionsPage>(
      "/api/adoptions/mine?pageSize=100",
      {
        token,
        networkMessage: "Can't reach FuRescue. Check your connection.",
        fallbackMessage: "We couldn't load your adoption applications.",
      },
    );

    return page.items.map(normalizeApplication);
  }

  async apply(
    input: AdoptionApplicationInput,
  ): Promise<CreatedAdoptionApplication> {
    const token = (await this.session.read())?.token;

    return requestJson<CreatedAdoptionApplication>("/api/adoptions", {
      method: "POST",
      token,
      body: input,
      networkMessage: "Can't reach FuRescue. Check your connection.",
      fallbackMessage: "We couldn't submit your adoption application.",
    });
  }

  async uploadValidId(photo: AdoptionIdUpload): Promise<string> {
    return this.uploads.uploadPhoto(photo);
  }
}
