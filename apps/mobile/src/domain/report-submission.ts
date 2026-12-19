/**
 * Resident street-animal report. Mirrors `POST /api/reports` and the shared
 * `createReportSchema` in core.
 */

import type { AssignmentStatus, ReportStatus } from "./rescuer";

export const REPORT_TYPES = ["stray", "injured", "abandoned"] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export const REPORT_SPECIES = ["dog", "cat", "unknown"] as const;
export type ReportSpecies = (typeof REPORT_SPECIES)[number];

export type ReportBreed = string;

/** Keep at most 11 national digits, normalising +63 / 63 / 9… prefixes to 09…. */
export function toNationalPhoneDigits(raw: string): string {
  let digits = raw.replace(/\D/g, "");

  if (digits.startsWith("63")) digits = `0${digits.slice(2)}`;
  else if (digits.startsWith("9") && digits.length <= 10) digits = `0${digits}`;

  return digits.slice(0, 11);
}

/** 09171234567 → 0917 123 4567 */
export function formatNationalPhone(digits: string): string {
  if (digits.length <= 4) return digits;
  if (digits.length <= 7) return `${digits.slice(0, 4)} ${digits.slice(4)}`;
  return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
}

/** 09171234567 → +639171234567 (what the API stores). */
export function toPhilippinePhoneE164(digits: string): string | undefined {
  return /^09\d{9}$/.test(digits) ? `+63${digits.slice(1)}` : undefined;
}

export const URGENCY_LEVELS = ["low", "medium", "high", "critical"] as const;
export type UrgencyLevel = (typeof URGENCY_LEVELS)[number];

export const MAX_REPORT_PHOTOS = 4;

/** A report attachment is either a still image or a short video. */
export type ReportMediaType = "photo" | "video";

const VIDEO_URL_PATTERN = /\.(mp4|m4v|mov|webm)(?:[?#]|$)/i;

/** Classifies an uploaded media URL by its stored file extension. */
export function reportMediaTypeFromUrl(url: string): ReportMediaType {
  return VIDEO_URL_PATTERN.test(url) ? "video" : "photo";
}

export interface Coordinates {
  latitude: number;
  longitude: number;
}

/** A local photo or video selected on the device, before it is uploaded. */
export interface ReportPhotoUpload {
  uri: string;
  fileName?: string | null;
  mimeType?: string | null;
}

/** One uploaded photo attached to a report. */
export interface ReportMedia {
  mediaType: ReportMediaType;
  fileUrl: string;
  fileSizeKb?: number;
}

export interface NewReportInput {
  reportType: ReportType;
  species: ReportSpecies;
  breed?: ReportBreed;
  reporterPhone?: string;
  description: string;
  urgencyLevel: UrgencyLevel;
  animalCount: number;
  latitude: number;
  longitude: number;
  barangayId?: number;
  locationLandmark?: string;
  media?: ReportMedia[];
}

export interface CreatedReport {
  id: string;
  reportCode: string;
  status: string;
}

export interface ReportStatusUpdate {
  status: ReportStatus;
  remarks: string | null;
  changedAt: string;
}

/** A resident-facing person reference (verifier, dispatcher, rescuer). */
export interface ReportPerson {
  id: string;
  name: string;
  phoneNumber?: string | null;
}

/** One entry in the report's lifecycle trail. */
export interface ReportTimelineEvent {
  status: ReportStatus;
  previousStatus: string | null;
  remarks: string | null;
  changedAt: string;
  changedBy: ReportPerson | null;
}

/** The rescue operation attached once a dispatcher assigns the report. */
export interface ReportAssignmentInfo {
  id: string;
  status: AssignmentStatus;
  assignedAt: string;
  acceptedAt: string | null;
  arrivedAt: string | null;
  completedAt: string | null;
  outcomeNotes: string | null;
  animalsRescued: number | null;
  rescuer: ReportPerson | null;
}

/** One of the resident's own reports, shown in the report history. */
export interface MyReport {
  id: string;
  reportCode: string;
  reportType: ReportType;
  species: ReportSpecies;
  urgencyLevel: UrgencyLevel;
  status: ReportStatus;
  description: string;
  animalCount: number;
  submittedAt: string;
  barangay: string | null;
  locationLandmark: string | null;
  latitude: number;
  longitude: number;
  media: Array<{ fileUrl: string }>;
  verifiedAt: string | null;
  verifier: ReportPerson | null;
  latestUpdate: ReportStatusUpdate | null;
  statusHistory: ReportTimelineEvent[];
  assignment: ReportAssignmentInfo | null;
}
