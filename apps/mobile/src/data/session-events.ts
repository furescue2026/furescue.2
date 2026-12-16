import { SecureSessionStorage } from "./session-storage";

const storage = new SecureSessionStorage();
const listeners = new Set<() => void>();
let handling: Promise<void> | null = null;

/** Registers a callback for when the stored session is no longer valid. */
export function subscribeSessionExpired(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Clears the stored session and notifies listeners so the UI can return to
 * the sign-in screen. Concurrent 401 responses share one cleanup pass.
 */
export function handleSessionExpired(): Promise<void> {
  if (!handling) {
    handling = (async () => {
      await storage.clear().catch(() => undefined);
      for (const listener of [...listeners]) {
        try {
          listener();
        } catch {
          // One broken listener must never block the sign-out redirect.
        }
      }
    })().finally(() => {
      handling = null;
    });
  }
  return handling;
}

/** Reads the JWT `exp` claim (milliseconds), or null when unavailable. */
function tokenExpiresAt(token: string): number | null {
  const segment = token.split(".")[1];
  if (!segment) return null;

  try {
    const base64 = segment.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const chars =
      "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let output = "";

    for (let index = 0; index < padded.length; index += 4) {
      const c1 = chars.indexOf(padded[index] ?? "");
      const c2 = chars.indexOf(padded[index + 1] ?? "");
      const c3 =
        padded[index + 2] === "="
          ? -1
          : chars.indexOf(padded[index + 2] ?? "");
      const c4 =
        padded[index + 3] === "="
          ? -1
          : chars.indexOf(padded[index + 3] ?? "");
      if (c1 < 0 || c2 < 0) return null;

      output += String.fromCharCode((c1 << 2) | (c2 >> 4));
      if (c3 >= 0) {
        output += String.fromCharCode(((c2 & 15) << 4) | (c3 >> 2));
      }
      if (c3 >= 0 && c4 >= 0) {
        output += String.fromCharCode(((c3 & 3) << 6) | c4);
      }
    }

    const payload = JSON.parse(output) as { exp?: unknown };
    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

/** Logs out immediately when the stored token's expiry has passed. */
export async function expireSessionIfEnded(): Promise<boolean> {
  const session = await storage.read();
  if (!session) return false;

  const expiresAt = tokenExpiresAt(session.token);
  if (expiresAt === null || expiresAt > Date.now()) return false;

  await handleSessionExpired();
  return true;
}
