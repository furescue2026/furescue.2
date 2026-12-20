import { Directory, File, Paths } from "expo-file-system";
import { Platform } from "react-native";

import type { QueuedReport, ReportQueue } from "@/domain/report-offline";
import type { ReportPhotoUpload } from "@/domain/report-submission";

const WEB_KEY = "furescue.report.queue";
const QUEUE_FILE = "furescue-report-queue.json";
const UPLOAD_DIR = "furescue-report-uploads";

/** Serializes read-modify-write cycles so two saves never clobber each other. */
let lock: Promise<unknown> = Promise.resolve();

function withLock<T>(work: () => Promise<T>): Promise<T> {
  const run = lock.then(work, work);
  lock = run.catch(() => undefined);
  return run;
}

function queueFile(): File {
  return new File(Paths.document, QUEUE_FILE);
}

async function readAll(): Promise<QueuedReport[]> {
  try {
    if (Platform.OS === "web") {
      const raw =
        typeof localStorage === "undefined"
          ? null
          : localStorage.getItem(WEB_KEY);
      return raw ? (JSON.parse(raw) as QueuedReport[]) : [];
    }

    const file = queueFile();
    if (!file.exists) return [];
    const raw = await file.text();
    return raw ? (JSON.parse(raw) as QueuedReport[]) : [];
  } catch {
    return [];
  }
}

async function writeAll(reports: QueuedReport[]): Promise<void> {
  const raw = JSON.stringify(reports);

  if (Platform.OS === "web") {
    if (typeof localStorage !== "undefined") localStorage.setItem(WEB_KEY, raw);
    return;
  }

  const file = queueFile();
  if (!file.exists) file.create({ intermediates: true });
  await file.write(raw);
}

function extensionFor(photo: ReportPhotoUpload): string {
  const name = photo.fileName ?? photo.uri.split("/").pop() ?? "";
  const match = name.match(/\.([a-z0-9]+)(?:[?#]|$)/i);
  if (match) return `.${match[1].toLowerCase()}`;
  return photo.mimeType?.startsWith("video/") ? ".mp4" : ".jpg";
}

function uploadDir(id: string): Directory {
  return new Directory(Paths.document, UPLOAD_DIR, id);
}

/** Copies picked media into app storage so it survives a cache purge/restart. */
async function persistPhotos(
  id: string,
  photos: ReportPhotoUpload[],
): Promise<ReportPhotoUpload[]> {
  if (photos.length === 0) return [];
  if (Platform.OS === "web") {
    // localStorage cannot hold binaries; keep the picker URIs as-is.
    return photos;
  }

  const dir = uploadDir(id);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });

  const saved: ReportPhotoUpload[] = [];
  for (const [index, photo] of photos.entries()) {
    try {
      const source = new File(photo.uri);
      if (!source.exists) continue;

      const target = new File(dir, `attachment-${index}${extensionFor(photo)}`);
      if (target.exists) target.delete();
      await source.copy(target);

      saved.push({
        uri: target.uri,
        fileName: target.name,
        mimeType: photo.mimeType,
      });
    } catch {
      // A single unreadable file should not drop the whole report.
    }
  }

  return saved.length > 0 ? saved : photos;
}

async function deletePhotos(id: string): Promise<void> {
  if (Platform.OS === "web") return;

  try {
    const dir = uploadDir(id);
    if (dir.exists) dir.delete();
  } catch {
    // Orphaned files are harmless; the OS cleans them up with the app.
  }
}

/** Deletes the offline report queue and any persisted attachments. */
export async function clearLocalReportStorage(): Promise<void> {
  await withLock(async () => {
    if (Platform.OS === "web") {
      if (typeof localStorage !== "undefined") {
        localStorage.removeItem(WEB_KEY);
      }
      return;
    }

    const file = queueFile();
    if (file.exists) file.delete();

    const dir = new Directory(Paths.document, UPLOAD_DIR);
    if (dir.exists) dir.delete();
  });
}

/** File/localStorage-backed queue. Survives app restarts and cache purges. */
export class LocalReportQueue implements ReportQueue {
  list(): Promise<QueuedReport[]> {
    return readAll();
  }

  async enqueue(
    draft: QueuedReport["draft"],
    photos: ReportPhotoUpload[],
    userId?: string,
  ): Promise<QueuedReport> {
    return withLock(async () => {
      const now = new Date().toISOString();
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const storedPhotos = await persistPhotos(id, photos);

      const report: QueuedReport = {
        id,
        userId,
        createdAt: now,
        updatedAt: now,
        attemptCount: 0,
        lastError: null,
        draft,
        photos: storedPhotos,
      };

      const current = await readAll();
      await writeAll([report, ...current]);
      return report;
    });
  }

  async update(id: string, patch: Partial<QueuedReport>): Promise<void> {
    await withLock(async () => {
      const current = await readAll();
      await writeAll(
        current.map((report) =>
          report.id === id
            ? { ...report, ...patch, id: report.id, updatedAt: new Date().toISOString() }
            : report,
        ),
      );
    });
  }

  async remove(id: string): Promise<void> {
    await withLock(async () => {
      const current = await readAll();
      await writeAll(current.filter((report) => report.id !== id));
    });
    await deletePhotos(id);
  }
}
