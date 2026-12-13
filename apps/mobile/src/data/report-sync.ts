import { AppState } from "react-native";

import type {
  OfflineReportSync,
  QueuedReport,
  ReportQueue,
  ReportSyncEvent,
  ReportSyncListener,
} from "@/domain/report-offline";
import type {
  ReportPhotoUpload,
  ReportMedia,
} from "@/domain/report-submission";
import { reportMediaTypeFromUrl } from "@/domain/report-submission";
import type { SessionStorage } from "@/domain/ports";

import { ApiError } from "./http";
import { isOnline, watchNetwork } from "./network";
import type { ReportSubmissionDataSource } from "./reports";
import { notifyReportSynced } from "./report-sync-notifications";

/** How often an open app retries the queue while it is waiting for internet. */
const RETRY_MS = 10_000;

function isNetworkError(error: unknown): boolean {
  return error instanceof ApiError && error.code === "NETWORK_ERROR";
}

/**
 * Drains the offline report queue. Retries on reconnect, on app foreground,
 * and on a gentle foreground timer; the background task calls `syncNow` too.
 */
export class ReportSyncCoordinator implements OfflineReportSync {
  private readonly listeners = new Set<ReportSyncListener>();
  private running: Promise<void> | null = null;
  private started = false;

  constructor(
    private readonly queue: ReportQueue,
    private readonly gateway: ReportSubmissionDataSource,
    private readonly session: SessionStorage,
  ) {}

  subscribe(listener: ReportSyncListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(event: ReportSyncEvent): void {
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch {
        // A broken listener must never stop the sync loop.
      }
    }
  }

  async list(): Promise<QueuedReport[]> {
    const reports = await this.queue.list();
    const session = await this.session.read();
    if (!session) return reports;

    return reports.filter(
      (report) => !report.userId || report.userId === session.user.id,
    );
  }

  async enqueue(
    draft: QueuedReport["draft"],
    photos: ReportPhotoUpload[],
    userId?: string,
  ): Promise<QueuedReport> {
    const report = await this.queue.enqueue(draft, photos, userId);
    this.emit({ type: "queued", report });
    this.emit({ type: "queue-changed" });
    // A connection may have returned before the OS emitted a state change;
    // try right away so the report never waits for the next timer tick.
    void this.syncNow();
    return report;
  }

  syncNow(): Promise<void> {
    if (this.running) return this.running;

    this.running = this.run().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async run(): Promise<void> {
    const session = await this.session.read();
    if (!session) return;
    if (!(await isOnline())) return;

    const reports = await this.queue.list();
    const mine = reports.filter(
      (report) => !report.userId || report.userId === session.user.id,
    );
    if (mine.length === 0) return;

    for (const report of mine) {
      this.emit({ type: "syncing", id: report.id });

      try {
        const media: ReportMedia[] = [];
        for (const photo of report.photos) {
          const fileUrl = await this.gateway.uploadPhoto(photo);
          media.push({
            mediaType: reportMediaTypeFromUrl(photo.uri),
            fileUrl,
          });
        }

        const created = await this.gateway.createReport({
          ...report.draft,
          media,
        });

        await this.queue.remove(report.id);
        this.emit({ type: "synced", id: report.id, report: created });
        void notifyReportSynced(created);
      } catch (error) {
        if (isNetworkError(error)) {
          // Still offline: keep everything queued and wait for the next retry.
          this.emit({ type: "queue-changed" });
          return;
        }

        const message =
          error instanceof Error ? error.message : "We couldn't send the report.";
        await this.queue.update(report.id, {
          attemptCount: report.attemptCount + 1,
          lastError: message,
        });
        this.emit({ type: "failed", id: report.id, message });
      }
    }

    this.emit({ type: "queue-changed" });
  }

  /** Starts foreground retries. Safe to call more than once. */
  start(): () => void {
    if (this.started) return () => undefined;
    this.started = true;

    const stopNetwork = watchNetwork((online) => {
      if (online) void this.syncNow();
    });
    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") void this.syncNow();
    });
    const timer = setInterval(() => {
      if (AppState.currentState === "active") void this.syncNow();
    }, RETRY_MS);

    void this.syncNow();

    return () => {
      this.started = false;
      stopNetwork();
      appState.remove();
      clearInterval(timer);
    };
  }
}
