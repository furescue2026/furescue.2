import { API_BASE_URL } from "./config";
import { handleSessionExpired } from "./session-events";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly code: string = "REQUEST_FAILED",
    readonly status?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface Envelope<T> {
  ok: boolean;
  data?: T;
  error?: { code: string; message: string };
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  token?: string;
  /** Identifies the mobile client so the API returns tokens instead of cookies. */
  mobile?: boolean;
  networkMessage: string;
  fallbackMessage: string;
}

/** Single HTTP entry point: unwraps the API envelope and normalises errors. */
export async function requestJson<T>(
  path: string,
  options: RequestOptions,
): Promise<T> {
  const headers: Record<string, string> = {};

  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.token) headers.authorization = `Bearer ${options.token}`;
  if (options.mobile) headers["x-client"] = "mobile";

  let response: Response;
  // A stalled request (radio hand-off, dead Wi-Fi) would otherwise keep the
  // offline queue's single sync lock held forever.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
    });
  } catch (cause) {
    if (__DEV__) {
      const token = options.token;
      console.warn(
        `[api] ${options.method ?? "GET"} ${API_BASE_URL}${path} failed`,
        {
          error: cause instanceof Error ? `${cause.name}: ${cause.message}` : cause,
          token: token
            ? {
                length: token.length,
                jwtLike: /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token),
              }
            : "none",
        },
      );
    }
    throw new ApiError(
      __DEV__
        ? `${options.networkMessage} [${API_BASE_URL}${path}]`
        : options.networkMessage,
      "NETWORK_ERROR",
    );
  } finally {
    clearTimeout(timeout);
  }

  const envelope = (await response.json().catch(() => null)) as Envelope<T> | null;

  if (!response.ok || !envelope?.ok || envelope.data === undefined) {
    const error = new ApiError(
      envelope?.error?.message ?? options.fallbackMessage,
      envelope?.error?.code,
      response.status,
    );
    // A request that carried a token was rejected as unauthenticated: the
    // session has ended, so clear it and send the app back to sign-in.
    if (
      options.token &&
      (response.status === 401 || error.code === "UNAUTHORIZED")
    ) {
      await handleSessionExpired();
    }
    throw error;
  }

  return envelope.data;
}
