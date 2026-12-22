import { prisma } from "../../db/prisma.ts";
import type { Prisma } from "../../generated/prisma/client.ts";
import type {
  AssignmentStatus,
  ReportStatus,
} from "../../generated/prisma/enums.ts";
import { analyticsRepository } from "../analytics/analytics.repository.ts";
import type { GeneratedReportDto } from "../analytics/analytics.types.ts";
import { animalsService } from "../animals/animals.service.ts";
import { notificationsService } from "../notifications/notifications.service.ts";
import { messagingService } from "../messaging/messaging.service.ts";
import { writeAuditLog } from "../../shared/audit.ts";
import { requireRole } from "../../shared/authz.ts";
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from "../../shared/errors.ts";
import type { Actor } from "../../shared/types.ts";
import { RescuesRepository, rescuesRepository } from "./rescues.repository.ts";
import { renderRescuerAnalyticsReportPdf } from "./rescuer-analytics-pdf.ts";
import type {
  OperationWithRelations,
  ReportMarkerWithRelations,
  RescuerMapReportWithRelations,
  RescuerOperationWithRelations,
  UnassignedWithRelations,
} from "./rescues.repository.ts";
import type {
  ReportMarkerRow,
  RescuerMapMarkerRow,
  ReportStatusCounts,
  RescueConsoleData,
  RescueMapData,
  RescueFeedEntry,
  RescueOperationRow,
  RescuerAssignmentRow,
  RescuerAnalyticsDto,
  RescuerAnalyticsRange,
  RescuerHistoryPayload,
  RescuerHomePayload,
  RescuerQueuePayload,
  RescuerWorkloadRow,
  UnassignedReportRow,
} from "./rescues.types.ts";

/** Field actions a rescuer can take, mapped 1:1 to mobile transitions. */
export type RescuerFieldAction =
  | "accept"
  | "decline"
  | "start_en_route"
  | "mark_on_site"
  | "complete"
  | "fail";

export interface RescuerTransitionInput {
  reason?: string;
  outcomeNotes?: string;
  animalsRescued?: number;
}

const RESCUER_TRANSITION_FROM: Record<RescuerFieldAction, AssignmentStatus[]> = {
  accept: ["pending"],
  decline: ["pending"],
  start_en_route: ["accepted"],
  mark_on_site: ["en_route"],
  complete: ["on_site"],
  fail: ["pending", "accepted", "en_route", "on_site"],
};

function reporterName(
  reporter: { firstName: string; lastName: string } | null | undefined,
): string {
  return reporter ? `${reporter.firstName} ${reporter.lastName}` : "Anonymous";
}

const ANALYTICS_DAY = 24 * 60 * 60 * 1000;
const ANALYTICS_STATUS_LABELS: Record<string, string> = {
  pending: "Pending offer",
  accepted: "Accepted",
  en_route: "En route",
  on_site: "On site",
  completed: "Completed",
  failed: "Failed",
  declined: "Declined",
};

function hoursBetweenDates(
  start: Date | null,
  end: Date | null,
): number | null {
  if (!start || !end) return null;
  const diff = end.getTime() - start.getTime();
  return diff >= 0 ? diff / (60 * 60 * 1000) : null;
}

function meanOf(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((total, value) => total + value, 0) / values.length;
}

function roundMetric(value: number, digits = 1): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function parseDateInput(value: string | undefined, endOfDay: boolean) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Resolves preset or custom date range for the rescuer report. */
function rescuerAnalyticsWindow(
  range: RescuerAnalyticsRange,
  fromInput?: string,
  toInput?: string,
) {
  const now = new Date();
  const customFrom = parseDateInput(fromInput, false);
  const customTo = parseDateInput(toInput, true);
  const to = customTo ?? now;
  let from = customFrom;

  if (!from) {
    from = new Date(to);
    from.setHours(0, 0, 0, 0);
    if (range === "7d") from.setDate(from.getDate() - 6);
    else if (range === "30d") from.setDate(from.getDate() - 29);
    else if (range === "90d") from.setDate(from.getDate() - 89);
    else if (range === "12m") {
      from.setMonth(from.getMonth() - 11);
      from.setDate(1);
    } else {
      from.setFullYear(2020, 0, 1);
    }
  }

  return {
    from,
    to,
    custom: Boolean(customFrom || customTo),
  };
}

function analyticsBuckets(from: Date, to: Date, monthly: boolean) {
  const buckets: Array<{ label: string; fullLabel: string; date: Date }> = [];
  const dayLabel = new Intl.DateTimeFormat("en-PH", {
    month: "short",
    day: "numeric",
  });
  const monthLabel = new Intl.DateTimeFormat("en-PH", {
    month: "short",
    year: "2-digit",
  });

  if (monthly) {
    const cursor = new Date(from.getFullYear(), from.getMonth(), 1);
    while (cursor <= to) {
      buckets.push({
        label: monthLabel.format(cursor),
        fullLabel: monthLabel.format(cursor),
        date: new Date(cursor),
      });
      cursor.setMonth(cursor.getMonth() + 1);
    }
  } else {
    const cursor = new Date(from);
    while (cursor <= to) {
      buckets.push({
        label: dayLabel.format(cursor),
        fullLabel: dayLabel.format(cursor),
        date: new Date(cursor),
      });
      cursor.setDate(cursor.getDate() + 1);
    }
  }
  return buckets;
}

function bucketIndex(
  buckets: Array<{ date: Date }>,
  when: Date,
  monthly: boolean,
) {
  return buckets.findIndex((bucket) =>
    monthly
      ? bucket.date.getFullYear() === when.getFullYear() &&
        bucket.date.getMonth() === when.getMonth()
      : bucket.date.getFullYear() === when.getFullYear() &&
        bucket.date.getMonth() === when.getMonth() &&
        bucket.date.getDate() === when.getDate(),
  );
}

function summarizeAssignments(operations: RescuerOperationWithRelations[]) {
  let completed = 0;
  let failed = 0;
  let declined = 0;
  let active = 0;
  let animalsRescued = 0;
  const barangays = new Set<number>();
  const responses: number[] = [];
  const completions: number[] = [];

  for (const operation of operations) {
    const status = operation.assignmentStatus;
    if (status === "completed") completed += 1;
    else if (status === "failed") failed += 1;
    else if (status === "declined") declined += 1;
    else active += 1;

    if (status === "completed") animalsRescued += operation.animalsRescued ?? 0;
    if (operation.report.barangayId != null) {
      barangays.add(operation.report.barangayId);
    }

    const response = hoursBetweenDates(
      operation.report.submittedAt,
      operation.arrivedAt ?? operation.acceptedAt,
    );
    if (response != null) responses.push(response);

    if (operation.completedAt) {
      const duration = hoursBetweenDates(
        operation.assignedAt,
        operation.completedAt,
      );
      if (duration != null) completions.push(duration);
    }
  }

  return {
    assigned: operations.length,
    completed,
    failed,
    declined,
    active,
    animalsRescued,
    activeBarangays: barangays.size,
    completionRate:
      operations.length > 0
        ? roundMetric((completed / operations.length) * 100)
        : 0,
    avgResponseHours: roundMetric(meanOf(responses)),
    avgCompletionHours: roundMetric(meanOf(completions)),
  };
}

function toOperationRow(operation: OperationWithRelations): RescueOperationRow {
  const report = operation.report;
  return {
    id: operation.id,
    reportId: report.id,
    reportCode: report.reportCode,
    reportType: report.reportType,
    reportStatus: report.status,
    species: report.species,
    urgencyLevel: report.urgencyLevel,
    description: report.description,
    barangay: report.barangay?.name ?? null,
    locationLandmark: report.locationLandmark,
    latitude: Number(report.latitude),
    longitude: Number(report.longitude),
    photoUrl: report.media[0]?.fileUrl ?? null,
    reporter: reporterName(report.reporter),
    rescuer: operation.rescuer
      ? {
          id: operation.rescuer.id,
          fullName: `${operation.rescuer.firstName} ${operation.rescuer.lastName}`,
        }
      : null,
    assignedBy: operation.assigner
      ? `${operation.assigner.firstName} ${operation.assigner.lastName}`
      : null,
    assignmentStatus: operation.assignmentStatus,
    assignedAt: operation.assignedAt.toISOString(),
    acceptedAt: operation.acceptedAt?.toISOString() ?? null,
    arrivedAt: operation.arrivedAt?.toISOString() ?? null,
    completedAt: operation.completedAt?.toISOString() ?? null,
    outcomeNotes: operation.outcomeNotes,
    animalsRescued: operation.animalsRescued,
    resultingAnimal: report.resultingAnimal
      ? { id: report.resultingAnimal.id, animalCode: report.resultingAnimal.animalCode }
      : null,
    statusHistory: report.statusHistory.map((entry) => ({
      id: entry.id,
      oldStatus: entry.oldStatus,
      newStatus: entry.newStatus,
      remarks: entry.remarks,
      changedAt: entry.changedAt.toISOString(),
      changedBy: entry.changer
        ? `${entry.changer.firstName} ${entry.changer.lastName}`
        : null,
    })),
  };
}

function toRescuerAssignment(
  operation: RescuerOperationWithRelations,
): import("./rescues.types.ts").RescuerAssignmentRow {
  const report = operation.report;
  const nextAction = (() => {
    switch (operation.assignmentStatus) {
      case "pending":
        return "accept" as const;
      case "accepted":
        return "start_en_route" as const;
      case "en_route":
        return "mark_on_site" as const;
      case "on_site":
        return "complete" as const;
      default:
        return null;
    }
  })();

  return {
    id: operation.id,
    reportId: report.id,
    reportCode: report.reportCode,
    status: operation.assignmentStatus,
    reportStatus: report.status,
    urgency: report.urgencyLevel,
    species: report.species,
    reportType: report.reportType,
    description: report.description,
    barangay: report.barangay?.name ?? null,
    landmark: report.locationLandmark,
    latitude: Number(report.latitude),
    longitude: Number(report.longitude),
    photoUrl: report.media[0]?.fileUrl ?? null,
    reporter: reporterName(report.reporter),
    reporterProfilePhotoUrl: report.reporter?.profilePhotoUrl ?? null,
    assignedBy: operation.assigner
      ? `${operation.assigner.firstName} ${operation.assigner.lastName}`
      : null,
    assignedByProfilePhotoUrl: operation.assigner?.profilePhotoUrl ?? null,
    reporterUserId: report.reporterUserId ?? null,
    assignedByUserId: operation.assignedBy ?? null,
    distanceKm: null,
    assignedAt: operation.assignedAt.toISOString(),
    completedAt: operation.completedAt?.toISOString() ?? null,
    nextAction,
  };
}

function toUnassignedRow(report: UnassignedWithRelations): UnassignedReportRow {
  return {
    reportId: report.id,
    reportCode: report.reportCode,
    reportType: report.reportType,
    species: report.species,
    urgencyLevel: report.urgencyLevel,
    description: report.description,
    barangay: report.barangay?.name ?? null,
    locationLandmark: report.locationLandmark,
    latitude: Number(report.latitude),
    longitude: Number(report.longitude),
    photoUrl: report.media[0]?.fileUrl ?? null,
    reporter: reporterName(report.reporter),
    submittedAt: report.submittedAt.toISOString(),
    verifiedAt: report.verifiedAt?.toISOString() ?? null,
  };
}

function toReportMarker(report: ReportMarkerWithRelations): ReportMarkerRow {
  const rescuer = report.rescueOperations[0]?.rescuer;
  return {
    reportId: report.id,
    reportCode: report.reportCode,
    reportStatus: report.status,
    reportType: report.reportType,
    species: report.species,
    urgencyLevel: report.urgencyLevel,
    description: report.description,
    barangay: report.barangay?.name ?? null,
    locationLandmark: report.locationLandmark,
    latitude: Number(report.latitude),
    longitude: Number(report.longitude),
    photoUrl: report.media[0]?.fileUrl ?? null,
    reporter: reporterName(report.reporter),
    submittedAt: report.submittedAt.toISOString(),
    verifiedAt: report.verifiedAt?.toISOString() ?? null,
    rescuer: rescuer
      ? {
          id: rescuer.id,
          fullName: `${rescuer.firstName} ${rescuer.lastName}`,
          profilePhotoUrl: rescuer.profilePhotoUrl,
        }
      : null,
    assignmentStatus: report.rescueOperations[0]?.assignmentStatus ?? null,
    statusHistory: report.statusHistory.map((entry) => ({
      id: entry.id,
      oldStatus: entry.oldStatus,
      newStatus: entry.newStatus,
      remarks: entry.remarks,
      changedAt: entry.changedAt.toISOString(),
      changedBy: entry.changer
        ? `${entry.changer.firstName} ${entry.changer.lastName}`
        : null,
    })),
  };
}

function toRescuerMapMarker(
  report: RescuerMapReportWithRelations,
): RescuerMapMarkerRow {
  const rescuer = report.rescueOperations[0]?.rescuer;
  return {
    reportId: report.id,
    reportCode: report.reportCode,
    reportStatus: report.status,
    reportType: report.reportType,
    species: report.species,
    urgencyLevel: report.urgencyLevel,
    description: report.description,
    barangay: report.barangay?.name ?? null,
    locationLandmark: report.locationLandmark,
    latitude: Number(report.latitude),
    longitude: Number(report.longitude),
    photoUrl: report.media[0]?.fileUrl ?? null,
    reporter: reporterName(report.reporter),
    submittedAt: report.submittedAt.toISOString(),
    verifiedAt: report.verifiedAt?.toISOString() ?? null,
    rescuer: rescuer
      ? {
          id: rescuer.id,
          fullName: `${rescuer.firstName} ${rescuer.lastName}`,
          profilePhotoUrl: rescuer.profilePhotoUrl,
        }
      : null,
    assignmentStatus: report.rescueOperations[0]?.assignmentStatus ?? null,
  };
}

function buildFeed(operations: RescueOperationRow[]): RescueFeedEntry[] {
  const entries: RescueFeedEntry[] = [];

  for (const operation of operations) {
    const actor = operation.rescuer?.fullName ?? "System";
    const base = {
      reportId: operation.reportId,
      reportCode: operation.reportCode,
      actor,
    };

    const milestones: Array<{
      kind: RescueFeedEntry["kind"];
      at: string | null;
      actor?: string;
    }> = [
      { kind: "assigned", at: operation.assignedAt, actor: operation.assignedBy ?? "Admin" },
      { kind: "accepted", at: operation.acceptedAt },
      { kind: "arrived", at: operation.arrivedAt },
      { kind: "completed", at: operation.completedAt },
    ];

    if (operation.assignmentStatus === "failed") {
      milestones.push({ kind: "failed", at: operation.completedAt ?? operation.assignedAt });
    }
    if (operation.assignmentStatus === "declined") {
      milestones.push({ kind: "declined", at: operation.assignedAt });
    }

    for (const milestone of milestones) {
      if (!milestone.at) continue;
      entries.push({
        ...base,
        id: `${operation.id}:${milestone.kind}`,
        kind: milestone.kind,
        actor: milestone.actor ?? actor,
        at: milestone.at,
      });
    }
  }

  return entries.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 16);
}

export class RescuesService {
  constructor(private readonly repo: RescuesRepository = rescuesRepository) {}

  /** Single read model for the command center panes. */
  /** Assignment offers still waiting on a rescuer response. */
  countPendingOffers(): Promise<number> {
    return prisma.rescueOperation.count({
      where: { assignmentStatus: "pending" },
    });
  }

  /** Report map read model: only the reports and their status counts. */
  async map(): Promise<RescueMapData> {
    const [reportsRaw, grouped] = await Promise.all([
      this.repo.listReports(),
      this.repo.groupReportStatuses(),
    ]);

    const reports = reportsRaw.map(toReportMarker);
    const reportCounts = {
      submitted: 0,
      verified: 0,
      assigned: 0,
      in_progress: 0,
      rescued: 0,
      unable_to_locate: 0,
      rejected: 0,
      closed: 0,
      total: 0,
    } as ReportStatusCounts;

    for (const group of grouped) {
      reportCounts[group.status] = group._count._all;
      reportCounts.total += group._count._all;
    }

    return { reports, reportCounts };
  }

  async console(): Promise<RescueConsoleData> {
    const since = new Date();
    since.setHours(0, 0, 0, 0);

    const [
      reportsRaw,
      operationsRaw,
      unassignedRaw,
      grouped,
      workloadIds,
      rescuers,
      unassigned,
      completedToday,
    ] = await Promise.all([
      this.repo.listReports(),
      this.repo.listOperations(),
      this.repo.listUnassigned(),
      this.repo.groupStatuses(),
      this.repo.listOpenRescuerIds(),
      this.repo.listActiveRescuers(),
      this.repo.countUnassigned(),
      this.repo.countCompletedToday(since),
    ]);

    const reports = reportsRaw.map(toReportMarker);
    const reportCounts = {
      submitted: 0,
      verified: 0,
      assigned: 0,
      in_progress: 0,
      rescued: 0,
      unable_to_locate: 0,
      rejected: 0,
      closed: 0,
      total: reports.length,
    } as ReportStatusCounts;

    for (const report of reports) {
      reportCounts[report.reportStatus] += 1;
    }

    const operations = operationsRaw.map(toOperationRow);
    const unassignedRows = unassignedRaw.map(toUnassignedRow);

    const byStatus = Object.fromEntries(
      grouped.map((group) => [group.assignmentStatus, group._count._all]),
    ) as Record<string, number>;

    const riskCount = workloadIds.reduce((total, row) => total + row._count._all, 0);
    const countByRescuer = new Map(
      workloadIds.map((row) => [row.rescuerUserId, row._count._all]),
    );

    const workload: RescuerWorkloadRow[] = rescuers.map((rescuer) => ({
      id: rescuer.id,
      fullName: `${rescuer.firstName} ${rescuer.lastName}`,
      openCount: countByRescuer.get(rescuer.id) ?? 0,
    }));

    return {
      reports,
      reportCounts,
      operations,
      unassigned: unassignedRows,
      workload,
      counts: {
        unassigned,
        pending: byStatus.pending ?? 0,
        inField:
          (byStatus.accepted ?? 0) + (byStatus.en_route ?? 0) + (byStatus.on_site ?? 0),
        completed: byStatus.completed ?? 0,
        issues: (byStatus.declined ?? 0) + (byStatus.failed ?? 0),
        completedToday,
        total: riskCount + (byStatus.completed ?? 0) + (byStatus.declined ?? 0) + (byStatus.failed ?? 0),
      },
      feed: buildFeed(operations),
    };
  }

  /**
   * Every assignment the signed-in rescuer owns, newest first. The mobile
   * selectors derive Today's stats/sections and the history groups from this
   * single snapshot so the counts always reconcile with the operations table.
   */
  async rescuerHome(actor: Actor | undefined): Promise<RescuerHomePayload> {
    const rescuer = requireRole(actor, "rescuer");
    const [operations, unreadNotifications, unreadMessages, queueCount] =
      await Promise.all([
        this.repo.listMine(rescuer.userId),
        notificationsService.unreadCount(rescuer.userId),
        messagingService.unreadForUser(rescuer.userId),
        this.repo.countUnassigned(),
      ]);

    return {
      asOf: new Date().toISOString(),
      assignments: operations.map(toRescuerAssignment),
      unreadNotifications,
      unreadMessages,
      queueCount,
    };
  }

  /** Open assignments for the signed-in rescuer's queue page only. */
  async rescuerOpenAssignments(
    actor: Actor | undefined,
  ): Promise<RescuerAssignmentRow[]> {
    const rescuer = requireRole(actor, "rescuer");
    const operations = await this.repo.listMineByStatus(rescuer.userId, [
      "pending",
      "accepted",
      "en_route",
      "on_site",
    ]);
    return operations.map(toRescuerAssignment);
  }

  /** Lightweight counts for the rescuer shell: no full operation rows. */
  async rescuerNav(actor: Actor | undefined): Promise<{
    assignedCount: number;
    unreadMessages: number;
    unreadNotifications: number;
  }> {
    const rescuer = requireRole(actor, "rescuer");
    const [assignedCount, unreadNotifications, unreadMessages] =
      await Promise.all([
        this.repo.countMineByStatus(rescuer.userId, [
          "pending",
          "accepted",
          "en_route",
          "on_site",
        ]),
        notificationsService.unreadCount(rescuer.userId),
        messagingService.unreadForUser(rescuer.userId),
      ]);
    return { assignedCount, unreadMessages, unreadNotifications };
  }

  /** Completed, failed and declined operations owned by the rescuer. */
  async rescuerHistory(actor: Actor | undefined): Promise<RescuerHistoryPayload> {
    const rescuer = requireRole(actor, "rescuer");
    const operations = await this.repo.listMineByStatus(rescuer.userId, [
      "completed",
      "failed",
      "declined",
    ]);
    return { assignments: operations.map(toRescuerAssignment) };
  }

  /**
   * Personal performance report for the signed-in rescuer. Scoped to the
   * operations they own and the selected range, so the numbers always match
   * their queue and history.
   */
  async rescuerAnalytics(
    actor: Actor | undefined,
    input: {
      range?: RescuerAnalyticsRange;
      from?: string;
      to?: string;
    } = {},
  ): Promise<RescuerAnalyticsDto> {
    const rescuer = requireRole(actor, "rescuer");
    const range = input.range ?? "30d";
    const { from, to, custom } = rescuerAnalyticsWindow(
      range,
      input.from,
      input.to,
    );

    const operations = await this.repo.listMine(rescuer.userId, 1000);
    const generated = await analyticsRepository.generatedReportsBy(rescuer.userId);
    const inRange = operations.filter(
      (operation) =>
        operation.assignedAt >= from && operation.assignedAt <= to,
    );
    const current = summarizeAssignments(inRange);

    const span = to.getTime() - from.getTime();
    const previousFrom = new Date(from.getTime() - span - 1);
    const previousTo = new Date(from.getTime() - 1);
    const previous = summarizeAssignments(
      operations.filter(
        (operation) =>
          operation.assignedAt >= previousFrom &&
          operation.assignedAt <= previousTo,
      ),
    );

    const monthly = span > 120 * ANALYTICS_DAY;
    const buckets = analyticsBuckets(from, to, monthly);
    const assignedSeries = buckets.map(() => 0);
    const completedSeries = buckets.map(() => 0);

    for (const operation of inRange) {
      const assignedIndex = bucketIndex(buckets, operation.assignedAt, monthly);
      if (assignedIndex >= 0) assignedSeries[assignedIndex]! += 1;
      if (operation.completedAt) {
        const completedIndex = bucketIndex(
          buckets,
          operation.completedAt,
          monthly,
        );
        if (completedIndex >= 0) completedSeries[completedIndex]! += 1;
      }
    }

    const statusCounts: Record<string, number> = {};
    const urgencyCounts: Record<string, number> = {};
    const speciesCounts: Record<string, number> = {};
    for (const operation of inRange) {
      statusCounts[operation.assignmentStatus] =
        (statusCounts[operation.assignmentStatus] ?? 0) + 1;
      urgencyCounts[operation.report.urgencyLevel] =
        (urgencyCounts[operation.report.urgencyLevel] ?? 0) + 1;
      speciesCounts[operation.report.species] =
        (speciesCounts[operation.report.species] ?? 0) + 1;
    }

    const byBarangay = new Map<
      string,
      { assigned: number; completed: number; responses: number[] }
    >();
    for (const operation of inRange) {
      const name = operation.report.barangay?.name ?? "Unspecified";
      const entry = byBarangay.get(name) ?? {
        assigned: 0,
        completed: 0,
        responses: [],
      };
      entry.assigned += 1;
      if (operation.assignmentStatus === "completed") entry.completed += 1;
      const response = hoursBetweenDates(
        operation.report.submittedAt,
        operation.arrivedAt ?? operation.acceptedAt,
      );
      if (response != null) entry.responses.push(response);
      byBarangay.set(name, entry);
    }

    const recent = [...inRange]
      .sort((a, b) => b.assignedAt.getTime() - a.assignedAt.getTime())
      .slice(0, 8)
      .map((operation) => ({
        id: operation.id,
        reportCode: operation.report.reportCode,
        status: operation.assignmentStatus,
        urgency: operation.report.urgencyLevel,
        species: operation.report.species,
        barangay: operation.report.barangay?.name ?? null,
        assignedAt: operation.assignedAt.toISOString(),
        completedAt: operation.completedAt?.toISOString() ?? null,
      }));
    const toReport = (
      row: (typeof generated)[number],
    ): GeneratedReportDto => ({
      id: row.id,
      kind: row.reportKind,
      dateFrom: row.dateFrom.toISOString(),
      dateTo: row.dateTo.toISOString(),
      format: row.format,
      generatedBy: row.author
        ? `${row.author.firstName} ${row.author.lastName}`.trim()
        : null,
      fileUrl: row.fileUrl,
      createdAt: row.createdAt.toISOString(),
    });

    return {
      filters: {
        range,
        from: from.toISOString(),
        to: to.toISOString(),
        custom,
      },
      kpis: current,
      deltas: {
        assigned: current.assigned - previous.assigned,
        completed: current.completed - previous.completed,
        completionRate: roundMetric(
          current.completionRate - previous.completionRate,
        ),
        avgResponseHours: roundMetric(
          current.avgResponseHours - previous.avgResponseHours,
        ),
      },
      activity: buckets.map((bucket, position) => ({
        label: bucket.label,
        fullLabel: bucket.fullLabel,
        assigned: assignedSeries[position]!,
        completed: completedSeries[position]!,
      })),
      statusMix: Object.entries(statusCounts).map(([key, value]) => ({
        label: ANALYTICS_STATUS_LABELS[key] ?? key,
        value,
      })),
      urgencyMix: Object.entries(urgencyCounts).map(([key, value]) => ({
        label: key.charAt(0).toUpperCase() + key.slice(1),
        value,
      })),
      speciesMix: Object.entries(speciesCounts).map(([key, value]) => ({
        label: key === "unknown" ? "Unknown" : key.charAt(0).toUpperCase() + key.slice(1),
        value,
      })),
      barangayTable: Array.from(byBarangay.entries())
        .map(([barangay, entry]) => ({
          barangay,
          assigned: entry.assigned,
          completed: entry.completed,
          completionRate:
            entry.assigned > 0
              ? roundMetric((entry.completed / entry.assigned) * 100)
              : 0,
          avgResponseHours: roundMetric(meanOf(entry.responses)),
        }))
        .sort((a, b) => b.assigned - a.assigned),
      recent,
      generatedReports: generated.map(toReport),
    };
  }

  async createAnalyticsReport(
    input: { from: Date; to: Date },
    actor?: Actor,
  ): Promise<GeneratedReportDto> {
    const rescuer = requireRole(actor, "rescuer");
    const row = await analyticsRepository.createGeneratedReport({
      reportKind: "all",
      dateFrom: input.from,
      dateTo: input.to,
      format: "pdf",
      generatedBy: rescuer.userId,
    });
    const fileUrl = `/api/rescuer/analytics/reports/${row.id}/download`;
    await analyticsRepository.updateGeneratedReportFileUrl(row.id, fileUrl);
    return {
      id: row.id,
      kind: row.reportKind,
      dateFrom: row.dateFrom.toISOString(),
      dateTo: row.dateTo.toISOString(),
      format: row.format,
      generatedBy: null,
      fileUrl,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async generateAnalyticsReportPdf(
    id: string,
    actor?: Actor,
  ): Promise<{ filename: string; content: Uint8Array }> {
    const rescuer = requireRole(actor, "rescuer");
    const row = await analyticsRepository.findGeneratedReportById(id);
    if (!row) throw new NotFoundError("Generated report not found");
    if (row.generatedBy !== rescuer.userId) {
      throw new ForbiddenError("This report belongs to another account");
    }

    const from = new Date(row.dateFrom);
    from.setHours(0, 0, 0, 0);
    const to = new Date(row.dateTo);
    to.setHours(23, 59, 59, 999);
    const fromInput = from.toISOString().slice(0, 10);
    const toInput = to.toISOString().slice(0, 10);

    const data = await this.rescuerAnalytics(actor, {
      range: "all",
      from: fromInput,
      to: toInput,
    });
    const generatedBy = row.author
      ? `${row.author.firstName} ${row.author.lastName}`.trim()
      : null;
    const content = renderRescuerAnalyticsReportPdf({
      from,
      to,
      generatedBy,
      generatedAt: row.createdAt,
      data,
    });
    return {
      filename: `furescue-rescuer-report-${fromInput}-to-${toInput}.pdf`,
      content,
    };
  }

  /**
   * Every geotagged report for the rescuer explore map. Uses the same read
   * model as the admin report map so the pins sit on the real coordinates.
   */
  async rescuerMap(actor: Actor | undefined): Promise<RescuerMapMarkerRow[]> {
    requireRole(actor, "rescuer");
    const reports = await this.repo.listReportsForRescuer();
    return reports.map(toRescuerMapMarker);
  }

  /** Verified reports still waiting for an admin to dispatch them. */
  async rescuerQueue(actor: Actor | undefined): Promise<RescuerQueuePayload> {
    requireRole(actor, "rescuer");
    const reports = await this.repo.listUnassigned();
    return {
      reports: reports.map((report) => ({
        id: report.id,
        reportCode: report.reportCode,
        reportStatus: report.status,
        reportType: report.reportType,
        species: report.species,
        urgency: report.urgencyLevel,
        description: report.description,
        barangay: report.barangay?.name ?? null,
        landmark: report.locationLandmark,
        latitude: Number(report.latitude),
        longitude: Number(report.longitude),
        distanceKm: null,
        submittedAt: report.submittedAt.toISOString(),
        verifiedAt: report.verifiedAt?.toISOString() ?? null,
      })),
    };
  }

  /** One assignment, only if it belongs to the signed-in rescuer. */
  async rescuerAssignment(
    id: string,
    actor: Actor | undefined,
  ): Promise<RescuerAssignmentRow> {
    const rescuer = requireRole(actor, "rescuer");
    const operation = await this.repo.getOperation(id);
    if (operation.rescuerUserId !== rescuer.userId) {
      throw new ForbiddenError("This assignment belongs to another rescuer");
    }
    return toRescuerAssignment(operation);
  }

  /**
   * Field actions taken by the rescuer. Each action is guarded by the current
   * assignment status, mirrors the report status, and notifies the reporter or
   * dispatch team so the admin console updates from the same rows.
   */
  async rescuerTransition(
    id: string,
    action: RescuerFieldAction,
    actor: Actor | undefined,
    input: RescuerTransitionInput = {},
  ): Promise<RescuerAssignmentRow> {
    const rescuer = requireRole(actor, "rescuer");
    const operation = await this.repo.getOperation(id);

    if (operation.rescuerUserId !== rescuer.userId) {
      throw new ForbiddenError("This assignment belongs to another rescuer");
    }
    if (!RESCUER_TRANSITION_FROM[action].includes(operation.assignmentStatus)) {
      throw new ConflictError(
        `Cannot ${action} an assignment that is "${operation.assignmentStatus}"`,
      );
    }

    const now = new Date();
    const note = input.reason?.trim() || input.outcomeNotes?.trim() || null;
    const report = operation.report;

    await prisma.$transaction(async (tx) => {
      const operationUpdate: Prisma.RescueOperationUpdateInput = {};
      let reportStatus: ReportStatus | null = null;
      let title = "";
      let body = "";

      switch (action) {
        case "accept":
          operationUpdate.assignmentStatus = "accepted";
          operationUpdate.acceptedAt = now;
          reportStatus = "in_progress";
          title = "Rescuer accepted your report";
          body = `${report.reportCode}: help is on the way.`;
          break;
        case "decline":
          operationUpdate.assignmentStatus = "declined";
          operationUpdate.outcomeNotes = note ?? "Declined by rescuer";
          reportStatus = "verified";
          break;
        case "start_en_route":
          operationUpdate.assignmentStatus = "en_route";
          reportStatus = "in_progress";
          title = "Rescuer is en route";
          body = `${report.reportCode}: your rescuer is on the way.`;
          break;
        case "mark_on_site":
          operationUpdate.assignmentStatus = "on_site";
          operationUpdate.arrivedAt = now;
          title = "Rescuer arrived";
          body = `${report.reportCode}: your rescuer has arrived.`;
          break;
        case "complete":
          operationUpdate.assignmentStatus = "completed";
          operationUpdate.completedAt = now;
          operationUpdate.outcomeNotes = note;
          operationUpdate.animalsRescued = input.animalsRescued ?? null;
          reportStatus = "rescued";
          title = "Rescue completed";
          body = `${report.reportCode}: the animal has been rescued.`;
          break;
        case "fail":
          operationUpdate.assignmentStatus = "failed";
          operationUpdate.completedAt = now;
          operationUpdate.outcomeNotes = note ?? "Reported a problem in the field";
          reportStatus = "unable_to_locate";
          break;
      }

      await this.repo.updateOperation(id, operationUpdate, tx);

      if (reportStatus && reportStatus !== report.status) {
        await this.repo.updateReport(operation.reportId, { status: reportStatus }, tx);
        await this.repo.addReportHistory(
          {
            reportId: operation.reportId,
            oldStatus: report.status,
            newStatus: reportStatus,
            changedBy: rescuer.userId,
            remarks: note,
            changedAt: now,
          },
          tx,
        );
      }

      if (report.reporterUserId && title) {
        await notificationsService.notify(
          {
            recipientUserId: report.reporterUserId,
            notificationType: "rescue_assignment",
            title,
            body: body.slice(0, 255),
            referenceType: "report",
            referenceId: operation.reportId,
          },
          tx,
        );
      }

      if (action === "decline" || action === "fail") {
        await notificationsService.notifyAdmins(
          {
            notificationType: "rescue_assignment",
            title:
              action === "decline"
                ? "Rescuer declined an assignment"
                : "Field problem reported",
            body: `${report.reportCode}: ${note ?? "No reason provided"}`.slice(0, 255),
            referenceType: "report",
            referenceId: operation.reportId,
          },
          tx,
        );
      }

      await writeAuditLog(tx, {
        userId: rescuer.userId,
        action: `rescuer_${action}_assignment`,
        entityType: "rescue_operation",
        entityId: id,
        oldValue: { status: operation.assignmentStatus },
        newValue: { status: operationUpdate.assignmentStatus, reportStatus, note },
      });
    });

    return toRescuerAssignment(await this.repo.getOperation(id));
  }

  /** Cancel a dispatch. The report returns to the verified queue. */
  async cancel(id: string, actor: Actor | undefined, reason?: string): Promise<void> {
    const admin = requireRole(actor, "admin");
    const operation = await this.repo.getOperation(id);

    if (operation.assignmentStatus === "completed") {
      throw new ConflictError("Completed rescues cannot be cancelled");
    }

    const now = new Date();
    const note = reason?.trim() || "Assignment cancelled by admin";

    await prisma.$transaction(async (tx) => {
      await this.repo.updateOperation(
        id,
        { assignmentStatus: "declined", outcomeNotes: note },
        tx,
      );

      if (operation.report.status === "assigned") {
        await this.repo.updateReport(operation.reportId, { status: "verified" }, tx);
        await this.repo.addReportHistory(
          {
            reportId: operation.reportId,
            oldStatus: "assigned",
            newStatus: "verified",
            changedBy: admin.userId,
            remarks: note,
            changedAt: now,
          },
          tx,
        );
      }

      await notificationsService.notify(
        {
          recipientUserId: operation.rescuerUserId,
          notificationType: "rescue_assignment",
          title: "Assignment cancelled",
          body: `${operation.report.reportCode}: ${note}`,
          referenceType: "report",
          referenceId: operation.reportId,
        },
        tx,
      );

      await writeAuditLog(tx, {
        userId: admin.userId,
        action: "cancel_rescue_assignment",
        entityType: "rescue_operation",
        entityId: id,
        oldValue: { status: operation.assignmentStatus },
        newValue: { status: "declined", reason: note },
      });
    });
  }

  /** Close an operation as failed and flag the report for review. */
  async markFailed(
    id: string,
    actor: Actor | undefined,
    reason: string,
  ): Promise<void> {
    const admin = requireRole(actor, "admin");
    const operation = await this.repo.getOperation(id);
    const note = reason.trim();

    if (!note) throw new BadRequestError("A failure reason is required");
    if (operation.assignmentStatus === "completed") {
      throw new ConflictError("Completed rescues cannot be marked as failed");
    }

    const now = new Date();

    await prisma.$transaction(async (tx) => {
      await this.repo.updateOperation(
        id,
        { assignmentStatus: "failed", outcomeNotes: note, completedAt: now },
        tx,
      );

      const reportStatus = operation.report.status;
      if (reportStatus === "assigned" || reportStatus === "in_progress") {
        await this.repo.updateReport(
          operation.reportId,
          { status: "unable_to_locate" },
          tx,
        );
        await this.repo.addReportHistory(
          {
            reportId: operation.reportId,
            oldStatus: reportStatus,
            newStatus: "unable_to_locate",
            changedBy: admin.userId,
            remarks: note,
            changedAt: now,
          },
          tx,
        );
      }

      if (operation.report.reporterUserId) {
        await notificationsService.notify(
          {
            recipientUserId: operation.report.reporterUserId,
            notificationType: "rescue_assignment",
            title: "Rescue could not be completed",
            body: `${operation.report.reportCode}: ${note}`,
            referenceType: "report",
            referenceId: operation.reportId,
          },
          tx,
        );
      }

      await writeAuditLog(tx, {
        userId: admin.userId,
        action: "fail_rescue_operation",
        entityType: "rescue_operation",
        entityId: id,
        oldValue: { status: operation.assignmentStatus },
        newValue: { status: "failed", reason: note },
      });
    });
  }

  /** Create (once) the animal intake record for a completed rescue. */
  async createIntake(
    id: string,
    actor: Actor | undefined,
  ): Promise<{ id: string; animalCode: string }> {
    const admin = requireRole(actor, "admin");
    const operation = await this.repo.getOperation(id);

    if (operation.report.resultingAnimal) {
      return operation.report.resultingAnimal;
    }
    if (operation.assignmentStatus !== "completed") {
      throw new ConflictError("Only completed rescues can create an intake");
    }

    const report = await this.repo.findReport(operation.reportId);
    if (!report) throw new ConflictError("Report no longer exists");

    const animal = await animalsService.create(
      {
        species: report.species === "cat" ? "cat" : "dog",
        breedType: "mixed",
        sex: "unknown",
        originType: "rescue_report",
        sourceReportId: report.id,
        intakeDate: new Date(),
        description: report.description,
        ...(report.media.length
          ? {
              media: report.media.map((media, index) => ({
                mediaType: "photo" as const,
                fileUrl: media.fileUrl,
                sortOrder: index,
              })),
            }
          : {}),
      },
      { userId: admin.userId, role: admin.role, barangayId: admin.barangayId },
    );

    await prisma.$transaction(async (tx) => {
      await this.repo.addReportHistory(
        {
          reportId: report.id,
          oldStatus: report.status,
          newStatus: report.status,
          changedBy: admin.userId,
          remarks: `Intake created ${animal.animalCode}`,
          changedAt: new Date(),
        },
        tx,
      );

      await writeAuditLog(tx, {
        userId: admin.userId,
        action: "create_rescue_intake",
        entityType: "animal",
        entityId: animal.id,
        newValue: { animalCode: animal.animalCode, reportId: report.id },
      });

      if (report.reporterUserId) {
        await notificationsService.notify(
          {
            recipientUserId: report.reporterUserId,
            notificationType: "report_status",
            title: "Rescue complete — animal is safe",
            body: `${report.reportCode} was rescued and admitted as ${animal.animalCode}. Thank you for reporting.`,
            referenceType: "animal",
            referenceId: animal.id,
          },
          tx,
        );
      }
    });

    return { id: animal.id, animalCode: animal.animalCode };
  }
}

export const rescuesService = new RescuesService();
