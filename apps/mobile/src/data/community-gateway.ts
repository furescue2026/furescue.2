import type {
  CommunityFeed,
  CommunityPhotoUpload,
  CommunityPost,
  NewCommunityPost,
} from "@/domain/community";
import type { SessionStorage } from "@/domain/ports";
import { File as ExpoFile, UploadType } from "expo-file-system";
import { Platform } from "react-native";

import { webUrl, API_BASE_URL } from "./config";
import type { CommunityDataSource } from "./community";
import { ApiError, requestJson } from "./http";
import { handleSessionExpired } from "./session-events";

function absoluteUrl(url: string | null): string | null {
  if (!url) return null;
  return url.startsWith("/") ? webUrl(url) : url;
}

function photoFile(photo: CommunityPhotoUpload): { name: string; type: string } {
  const supported = ["image/jpeg", "image/png", "image/webp"] as const;
  const type = supported.includes(photo.mimeType as (typeof supported)[number])
    ? (photo.mimeType as string)
    : "image/jpeg";
  const extension = type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";

  const base = photo.fileName?.replace(/[^a-zA-Z0-9._-]/g, "_") || `photo.${extension}`;
  const name = /\.[a-z0-9]+$/i.test(base) ? base : `${base}.${extension}`;
  return { name, type };
}

function postPayload(input: NewCommunityPost) {
  return {
    name: input.name,
    species: input.species,
    breedType: input.breedType,
    sex: input.sex,
    estimatedAgeMonths: input.estimatedAgeMonths,
    size: input.size,
    colorMarkings: input.colorMarkings,
    temperament: input.temperament,
    description: input.description,
    media: (input.photoUrls ?? []).map((fileUrl, sortOrder) => ({
      mediaType: "photo" as const,
      fileUrl,
      sortOrder,
    })),
  };
}

function modelUrl(post: CommunityPost): string | null {
  if (!post.model3dUrl) return null;
  if (post.model3dUrl.includes("/storage/v1/object/public/")) {
    return post.model3dUrl;
  }
  return webUrl(`/api/animals/${post.id}/model3d`);
}

function normalize(post: CommunityPost): CommunityPost {
  return {
    ...post,
    primaryPhotoUrl: absoluteUrl(post.primaryPhotoUrl),
    model3dUrl: modelUrl(post),
    model3dThumbnailUrl: absoluteUrl(post.model3dThumbnailUrl),
    media: post.media.map((item) => ({
      ...item,
      fileUrl: absoluteUrl(item.fileUrl) ?? item.fileUrl,
    })),
    postedBy: post.postedBy
      ? {
          ...post.postedBy,
          profilePhotoUrl: absoluteUrl(post.postedBy.profilePhotoUrl),
        }
      : null,
  };
}

/** HTTP implementation of the community adoption feed. */
export class HttpCommunityGateway implements CommunityDataSource {
  constructor(private readonly session: SessionStorage) {}

  async loadFeed(): Promise<CommunityPost[]> {
    const token = (await this.session.read())?.token;

    const feed = await requestJson<CommunityFeed>("/api/community/posts", {
      token,
      networkMessage: "Can't reach FuRescue. Check your connection.",
      fallbackMessage: "We couldn't load the community feed.",
    });

    return feed.items.map(normalize);
  }

  async createPost(input: NewCommunityPost): Promise<CommunityPost> {
    const token = (await this.session.read())?.token;

    const post = await requestJson<CommunityPost>("/api/community/posts", {
      method: "POST",
      token,
      body: postPayload(input),
      networkMessage: "Can't reach FuRescue. Check your connection.",
      fallbackMessage: "We couldn't submit your adoption post.",
    });

    return normalize(post);
  }

  async updatePost(id: string, input: NewCommunityPost): Promise<CommunityPost> {
    const token = (await this.session.read())?.token;

    const post = await requestJson<CommunityPost>(`/api/community/posts/${id}`, {
      method: "PUT",
      token,
      body: postPayload(input),
      networkMessage: "Can't reach FuRescue. Check your connection.",
      fallbackMessage: "We couldn't save your changes.",
    });

    return normalize(post);
  }

  async deletePost(id: string): Promise<void> {
    const token = (await this.session.read())?.token;

    await requestJson<{ id: string }>(`/api/community/posts/${id}`, {
      method: "DELETE",
      token,
      networkMessage: "Can't reach FuRescue. Check your connection.",
      fallbackMessage: "We couldn't delete your post.",
    });
  }

  async getCurrentUserId(): Promise<string | null> {
    return (await this.session.read())?.user.id ?? null;
  }

  async uploadPhoto(photo: CommunityPhotoUpload): Promise<string> {
    const token = (await this.session.read())?.token;
    const file = photoFile(photo);
    const endpoint = `${API_BASE_URL}/api/community/uploads`;
    const headers = token ? { authorization: `Bearer ${token}` } : undefined;

    if (Platform.OS !== "web") {
      try {
        const nativeFile = new ExpoFile(photo.uri);
        if (__DEV__) {
          console.log("[api] community upload source", {
            uri: photo.uri,
            exists: nativeFile.exists,
            size: nativeFile.size,
            type: nativeFile.type,
          });
        }
        if (!nativeFile.exists) {
          throw new ApiError(
            "That photo is no longer available. Please choose it again.",
            "UPLOAD_FAILED",
          );
        }

        const result = await nativeFile.upload(endpoint, {
          httpMethod: "POST",
          uploadType: UploadType.MULTIPART,
          fieldName: "file",
          mimeType: file.type,
          headers,
        });

        const envelope = (() => {
          try {
            return JSON.parse(result.body) as UploadEnvelope;
          } catch {
            return null;
          }
        })();

        if (
          result.status < 200 ||
          result.status >= 300 ||
          !envelope?.ok ||
          !envelope.data?.url
        ) {
          throw uploadError(envelope, result.status);
        }

        return envelope.data.url;
      } catch (cause) {
        if (cause instanceof ApiError) throw cause;
        if (__DEV__) {
          console.warn("[api] POST /api/community/uploads failed", cause);
        }
        const detail =
          __DEV__ && cause instanceof Error ? ` (${cause.message})` : "";
        throw new ApiError(
          `We couldn't upload that photo. Check your connection and try again.${detail}`,
          "UPLOAD_FAILED",
        );
      }
    }

    const form = new FormData();
    const blob = await fetch(photo.uri)
      .then((response) => {
        if (!response.ok) throw new Error("Could not read the selected photo.");
        return response.blob();
      })
      .catch(() => {
        throw new ApiError(
          "We couldn't read that photo. Try choosing it again.",
          "UPLOAD_FAILED",
        );
      });
    form.append("file", blob, file.name);

    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: "POST",
        headers,
        body: form,
      });
    } catch (cause) {
      if (__DEV__) {
        console.warn("[api] POST /api/community/uploads failed", cause);
      }
      const detail =
        __DEV__ && cause instanceof Error ? ` (${cause.message})` : "";
      throw new ApiError(
        `${__DEV__ ? `Can't reach FuRescue. Check your connection. [${endpoint}]` : "Can't reach FuRescue. Check your connection."}${detail}`,
        "NETWORK_ERROR",
      );
    }

    const envelope = (await response.json().catch(() => null)) as UploadEnvelope | null;

    if (!response.ok || !envelope?.ok || !envelope.data?.url) {
      throw uploadError(envelope, response.status);
    }

    return envelope.data.url;
  }
}

interface UploadEnvelope {
  ok: boolean;
  data?: { url?: string };
  error?: { message?: string };
}

function uploadError(envelope: UploadEnvelope | null, status: number) {
  if (status === 401) void handleSessionExpired();
  return new ApiError(
    envelope?.error?.message ?? "We couldn't upload that photo.",
    "UPLOAD_FAILED",
    status,
  );
}
