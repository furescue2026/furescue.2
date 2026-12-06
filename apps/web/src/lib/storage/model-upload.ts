import { imageExtension, storeBytes } from "./image-upload";

/** Cap for a downloaded model; Tripo's textured `.glb` files are ~40 MB. */
const MAX_REMOTE_BYTES = 60 * 1024 * 1024;

/**
 * Downloads a remote asset (Tripo's signed `.glb` / thumbnail) and stores it
 * in our own bucket so the saved link does not expire with Tripo's CDN.
 */
export async function rehostRemoteFile(
  url: string,
  folder: string,
  fallbackExtension: string,
  origin: string,
): Promise<string> {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Could not download ${url} (${response.status})`);
  }

  const contentType = (response.headers.get("content-type") ?? "")
    .split(";")[0]
    .trim();
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength === 0) throw new Error("The downloaded file was empty.");
  if (bytes.byteLength > MAX_REMOTE_BYTES) {
    throw new Error("The downloaded file is too large to store.");
  }

  const extension = imageExtension(contentType) ?? fallbackExtension;
  return storeBytes(
    bytes,
    folder,
    extension,
    contentType || "application/octet-stream",
    origin,
  );
}
