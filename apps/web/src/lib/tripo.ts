/**
 * Minimal Tripo AI client for turning one animal photo into a 3D model.
 *
 * Docs: POST /task starts an `image_to_model` job, GET /task/{id} reports its
 * progress and, on success, the generated model URLs. The key is optional: the
 * admin UI keeps the button disabled until a real `TRIPO_API_KEY` is set.
 */

const DEFAULT_BASE_URL = "https://api.tripo3d.ai/v2/openapi";

export type TripoTaskStatus =
  | "queued"
  | "running"
  | "success"
  | "failed"
  | "cancelled"
  | "unknown";

export interface TripoTask {
  taskId: string;
  status: TripoTaskStatus;
  progress: number;
  modelUrl: string | null;
  thumbnailUrl: string | null;
}

interface TripoEnvelope<T> {
  code: number;
  message?: string;
  data: T;
}

interface TripoTaskPayload {
  task_id: string;
  status?: string;
  progress?: number;
  output?: {
    model?: string;
    pbr_model?: string;
    base_model?: string;
    rendered_image?: string;
  };
}

function apiKey(): string {
  return (process.env.TRIPO_API_KEY ?? "").trim();
}

/** True when a real key (not the checked-in placeholder) is present. */
export function isTripoConfigured(): boolean {
  const key = apiKey();
  return key.length > 0 && !key.toLowerCase().includes("your-tripo");
}

function baseUrl(): string {
  return (process.env.TRIPO_API_BASE_URL ?? DEFAULT_BASE_URL).replace(/\/$/, "");
}

function normalizeStatus(status: string | undefined): TripoTaskStatus {
  switch (status) {
    case "queued":
    case "running":
    case "success":
    case "failed":
    case "cancelled":
      return status;
    default:
      return "unknown";
  }
}

function toTask(payload: TripoTaskPayload): TripoTask {
  return {
    taskId: payload.task_id,
    status: normalizeStatus(payload.status),
    progress: typeof payload.progress === "number" ? payload.progress : 0,
    modelUrl:
      payload.output?.pbr_model ?? payload.output?.model ?? payload.output?.base_model ?? null,
    thumbnailUrl: payload.output?.rendered_image ?? null,
  };
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  if (!isTripoConfigured()) {
    throw new Error("3D generation is not configured. Add TRIPO_API_KEY to the environment.");
  }

  const response = await fetch(`${baseUrl()}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${apiKey()}`,
      "Content-Type": "application/json",
      ...init?.headers,
    },
    cache: "no-store",
  });

  const json = (await response.json().catch(() => null)) as TripoEnvelope<T> | null;

  if (!response.ok || !json || json.code !== 0) {
    throw new Error(json?.message ?? "Tripo could not process the request.");
  }

  return json.data;
}

/** Starts an image-to-3D job from a publicly reachable photo URL. */
export async function createImageToModelTask(imageUrl: string): Promise<TripoTask> {
  const data = await call<TripoTaskPayload>("/task", {
    method: "POST",
    body: JSON.stringify({
      type: "image_to_model",
      file: { type: "url", url: imageUrl },
    }),
  });
  return toTask(data);
}

/** Reads one job's status and, once finished, its model URLs. */
export async function getTripoTask(taskId: string): Promise<TripoTask> {
  const data = await call<TripoTaskPayload>(`/task/${encodeURIComponent(taskId)}`, {
    method: "GET",
  });
  return toTask(data);
}
