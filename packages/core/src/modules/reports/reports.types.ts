import type { Prisma } from "../../generated/prisma/client.ts";
import type { ReportStatus } from "../../generated/prisma/enums.ts";

/** Allowed lifecycle transitions — enforced by the lifecycle engine. */
export const REPORT_STATUS_TRANSITIONS: Record<ReportStatus, readonly ReportStatus[]> = {
  submitted: ["verified", "rejected"],
  verified: ["assigned", "rejected", "closed"],
  assigned: ["in_progress", "unable_to_locate", "rejected"],
  in_progress: ["rescued", "unable_to_locate"],
  rescued: ["closed"],
  unable_to_locate: ["closed"],
  rejected: [],
  closed: [],
};

/** Statuses that still need rescue work — used by duplicate detection. */
export const ACTIVE_REPORT_STATUSES = [
  "submitted",
  "verified",
  "assigned",
  "in_progress",
] as const satisfies readonly ReportStatus[];

export const reportDetailInclude = {
  reporter: { select: { id: true, firstName: true, lastName: true } },
  verifier: { select: { id: true, firstName: true, lastName: true, phoneNumber: true } },
  barangay: { select: { id: true, name: true } },
  media: { orderBy: { createdAt: "asc" } },
  resultingAnimal: { select: { id: true, animalCode: true, name: true } },
  statusHistory: {
    orderBy: { changedAt: "desc" },
    include: { changer: { select: { id: true, firstName: true, lastName: true } } },
  },
  rescueOperations: {
    orderBy: { assignedAt: "desc" },
    include: {
      rescuer: { select: { id: true, firstName: true, lastName: true, phoneNumber: true } },
    },
  },
} satisfies Prisma.ReportInclude;

export type ReportDetail = Prisma.ReportGetPayload<{ include: typeof reportDetailInclude }>;

/**
 * Trimmed relation set for list/card views. Selects only the fields the report
 * cards render, caps status history at the latest five entries, and keeps one
 * photo plus the current rescue assignment.
 */
export const reportCardInclude = {
  barangay: { select: { name: true } },
  reporter: { select: { firstName: true, lastName: true } },
  verifier: { select: { firstName: true, lastName: true, phoneNumber: true } },
  media: {
    where: { mediaType: "photo" },
    orderBy: { createdAt: "asc" },
    take: 1,
    select: { fileUrl: true },
  },
  resultingAnimal: { select: { animalCode: true } },
  statusHistory: {
    orderBy: { changedAt: "desc" },
    take: 5,
    select: {
      id: true,
      oldStatus: true,
      newStatus: true,
      remarks: true,
      changedAt: true,
    },
  },
  rescueOperations: {
    orderBy: { assignedAt: "desc" },
    take: 1,
    select: {
      assignmentStatus: true,
      assignedAt: true,
      rescuer: { select: { firstName: true, lastName: true, phoneNumber: true } },
    },
  },
} satisfies Prisma.ReportInclude;

export type ReportCardRecord = Prisma.ReportGetPayload<{
  include: typeof reportCardInclude;
}>;

export interface NearbyReport {
  id: string;
  reportCode: string;
  distanceMeters: number;
  submittedAt: Date;
}

export interface CreateReportInput {
  reportType: "stray" | "injured" | "abandoned";
  species: "dog" | "cat" | "unknown";
  breed?: string;
  reporterPhone?: string;
  description: string;
  urgencyLevel: "low" | "medium" | "high" | "critical";
  animalCount?: number;
  latitude: number;
  longitude: number;
  barangayId?: number;
  locationLandmark?: string;
  submittedAt?: Date;
  media?: Array<{ mediaType: "photo" | "video"; fileUrl: string; fileSizeKb?: number }>;
}

export interface ListReportsQuery {
  page?: number;
  pageSize?: number;
  status?: ReportStatus;
  reportType?: "stray" | "injured" | "abandoned";
  species?: "dog" | "cat" | "unknown";
  urgencyLevel?: "low" | "medium" | "high" | "critical";
  barangayId?: number;
  /** Internal scope: restrict the list to reports submitted by one user. */
  reporterUserId?: string;
  search?: string;
  from?: Date;
  to?: Date;
  includeDuplicates?: boolean;
}

export interface UpdateReportStatusInput {
  status: ReportStatus;
  remarks?: string;
  rejectionReason?: string;
}

export interface AssignRescuerInput {
  rescuerUserId: string;
  notes?: string;
}
