/**
 * Offline-first resident reporting. A report is either delivered immediately
 * or parked in a local queue that is retried automatically once the device has
 * internet again.
 */

import type {
  CreatedReport,
  NewReportInput,
  ReportPhotoUpload,
} from "./report-submission";

/** Everything needed to replay a report later, stored on the device. */
export type QueuedReportDraft = Omit<NewReportInput, "media">;

export interface QueuedReport {
  id: string;
  /** Owner at save time, so a different account never syncs someone else's report. */
  userId?: string;
  createdAt: string;
  updatedAt: string;
  attemptCount: number;
  lastError: string | null;
  draft: QueuedReportDraft;
  /** Local, persistent copies of the photos/videos picked on the device. */
  photos: ReportPhotoUpload[];
}

export type ReportSubmitResult =
  | { status: "submitted"; report: CreatedReport }
  | { status: "saved"; report: QueuedReport };

export type ReportSyncEvent =
  | { type: "queue-changed" }
  | { type: "queued"; report: QueuedReport }
  | { type: "syncing"; id: string }
  | { type: "synced"; id: string; report: CreatedReport }
  | { type: "failed"; id: string; message: string };

export type ReportSyncListener = (event: ReportSyncEvent) => void;

/** Outbound port for the on-device queue. */
export interface ReportQueue {
  list(): Promise<QueuedReport[]>;
  enqueue(
    draft: QueuedReportDraft,
    photos: ReportPhotoUpload[],
    userId?: string,
  ): Promise<QueuedReport>;
  update(id: string, patch: Partial<QueuedReport>): Promise<void>;
  remove(id: string): Promise<void>;
}

/** Inbound port the report screens use for offline saves. */
export interface OfflineReportSync {
  list(): Promise<QueuedReport[]>;
  enqueue(
    draft: QueuedReportDraft,
    photos: ReportPhotoUpload[],
    userId?: string,
  ): Promise<QueuedReport>;
  syncNow(): Promise<void>;
  subscribe(listener: ReportSyncListener): () => void;
}
