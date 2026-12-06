/**
 * Minimal Tripo AI client for turning one animal photo into a 3D model.
 *
 * Docs: POST /generation/image-to-model starts an image-to-3D job and
 * GET /tasks/{id} reports its progress and, on success, the generated model
 * URLs. The key is optional: the admin UI keeps the button disabled until a
 * real `TRIPO_API_KEY` is set.
 */

const DEFAULT_BASE_URL = "https://openapi.tripo3d.ai/v3";
const DEFAULT_MODEL = "v3.1-20260211";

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
    model_url?: string;
    pbr_model_url?: string;
    base_model_url?: string;
    rendered_image_url?: string;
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

/** Reads a boolean env flag. Textures cost extra credits, so they are configurable. */
function envFlag(name: string, fallback: boolean): boolean {
  const raw = (process.env[name] ?? "").trim().toLowerCase();
  if (!raw) return fallback;
  return raw !== "false" && raw !== "0" && raw !== "no";
}

function normalizeStatus(status: string | undefined): TripoTaskStatus {
  switch (status) {
    case "queued":
    case "running":
    case "success":
    case "failed":
    case "cancelled":
      return status;
    // v3 reports expired/banned tasks as terminal failures.
    case "banned":
    case "expired":
      return "failed";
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
      payload.output?.model_url ??
      payload.output?.pbr_model_url ??
      payload.output?.base_model_url ??
      null,
    thumbnailUrl: payload.output?.rendered_image_url ?? null,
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

/**
 * Face cap for the generated mesh. Tripo adaptively produces ~1.4M faces,
 * which makes a ~40 MB `.glb` that takes too long to download on a phone.
 * A mobile viewer needs far fewer; configurable via `TRIPO_FACE_LIMIT`.
 */
function faceLimit(): number {
  const value = Number(process.env.TRIPO_FACE_LIMIT ?? "");
  return Number.isFinite(value) && value >= 500 ? Math.round(value) : 40000;
}

/** Starts an image-to-3D job from a publicly reachable photo URL. */
export async function createImageToModelTask(imageUrl: string): Promise<TripoTask> {
  const texture = envFlag("TRIPO_TEXTURE", true);
  const data = await call<TripoTaskPayload>("/generation/image-to-model", {
    method: "POST",
    body: JSON.stringify({
      input: imageUrl,
      model: (process.env.TRIPO_MODEL_VERSION ?? DEFAULT_MODEL).trim(),
      texture,
      // PBR forces texture on, so it follows the texture flag to keep the 20-credit tier.
      pbr: texture && envFlag("TRIPO_PBR", true),
      face_limit: faceLimit(),
    }),
  });
  return toTask(data);
}

/** Reads one job's status and, once finished, its model URLs. */
export async function getTripoTask(taskId: string): Promise<TripoTask> {
  const data = await call<TripoTaskPayload>(`/tasks/${encodeURIComponent(taskId)}`, {
    method: "GET",
  });
  return toTask(data);
}
