import { randomInt } from "node:crypto";

import type { Prisma, ReportStatus } from "../../generated/prisma/client.ts";
import { prisma, type Db } from "../../db/prisma.ts";
import { NotFoundError } from "../../shared/errors.ts";
import type { Paginated } from "../../shared/types.ts";
import type { NormalizedPagination } from "../../shared/pagination.ts";
import {
  reportCardInclude,
  reportDetailInclude,
  type ListReportsQuery,
  type NearbyReport,
  type ReportCardRecord,
  type ReportDetail,
} from "./reports.types.ts";

export class ReportsRepository {
  constructor(private readonly db: Db = prisma) {}

  /** Builds a random, non-sequential human-readable report code. */
  async generateReportCode(tx: Prisma.TransactionClient = this.db): Promise<string> {
    const year = new Date().getFullYear();

    for (let attempt = 0; attempt < 10; attempt += 1) {
      const suffix = randomInt(0, 10_000_000).toString().padStart(7, "0");
      const code = `RPT-${year}-${suffix}`;
      const existing = await tx.report.findUnique({
        where: { reportCode: code },
        select: { id: true },
      });
      if (!existing) return code;
    }

    throw new Error("Failed to generate a unique report code");
  }

  create(
    data: Prisma.ReportUncheckedCreateInput,
    tx: Prisma.TransactionClient = this.db,
  ): Promise<ReportDetail> {
    return tx.report.create({ data, include: reportDetailInclude });
  }

  findById(id: string, tx: Prisma.TransactionClient = this.db): Promise<ReportDetail | null> {
    return tx.report.findFirst({ where: { id, deletedAt: null }, include: reportDetailInclude });
  }

  async getById(id: string): Promise<ReportDetail> {
    const report = await this.findById(id);
    if (!report) throw new NotFoundError("Report");
    return report;
  }

  /** Lightweight lifecycle read for transitions that don't need the full detail. */
  async getLifecycleState(id: string) {
    const report = await this.db.report.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, status: true, reporterUserId: true },
    });
    if (!report) throw new NotFoundError("Report");
    return report;
  }

  async list(
    query: ListReportsQuery,
    pagination: NormalizedPagination,
  ): Promise<Paginated<ReportDetail>> {
    const where = this.buildWhere(query);

    // Read-only list + count do not need a transaction. Running them outside
    // one avoids "Unable to start a transaction in the given time" when the
    // connection pool is busy (e.g. dashboard refresh bursts).
    const items = await this.db.report.findMany({
      where,
      include: reportDetailInclude,
      orderBy: [{ submittedAt: "desc" }],
      skip: pagination.skip,
      take: pagination.take,
    });
    const total = await this.db.report.count({ where });

    return {
      items,
      meta: {
        page: pagination.page,
        pageSize: pagination.pageSize,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / pagination.pageSize),
        hasNext: pagination.page * pagination.pageSize < total,
        hasPrevious: pagination.page > 1,
      },
    };
  }

  /** Card/list read that selects only the fields the report grid renders. */
  async listCards(
    query: ListReportsQuery,
    pagination: NormalizedPagination,
  ): Promise<Paginated<ReportCardRecord>> {
    const where = this.buildWhere(query);

    const items = await this.db.report.findMany({
      where,
      include: reportCardInclude,
      orderBy: [{ submittedAt: "desc" }],
      skip: pagination.skip,
      take: pagination.take,
    });
    const total = await this.db.report.count({ where });

    return {
      items,
      meta: {
        page: pagination.page,
        pageSize: pagination.pageSize,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / pagination.pageSize),
        hasNext: pagination.page * pagination.pageSize < total,
        hasPrevious: pagination.page > 1,
      },
    };
  }

  /** Count reports matching a query without loading any rows. */
  count(query: ListReportsQuery): Promise<number> {
    return this.db.report.count({ where: this.buildWhere(query) });
  }

  private buildWhere(query: ListReportsQuery): Prisma.ReportWhereInput {
    return {
      deletedAt: null,
      ...(query.includeDuplicates ? {} : { duplicateOfReportId: null }),
      ...(query.status ? { status: query.status } : {}),
      ...(query.reportType ? { reportType: query.reportType } : {}),
      ...(query.species ? { species: query.species } : {}),
      ...(query.urgencyLevel ? { urgencyLevel: query.urgencyLevel } : {}),
      ...(query.barangayId ? { barangayId: query.barangayId } : {}),
      ...(query.reporterUserId ? { reporterUserId: query.reporterUserId } : {}),
      ...(query.from || query.to
        ? {
            submittedAt: {
              ...(query.from ? { gte: query.from } : {}),
              ...(query.to ? { lte: query.to } : {}),
            },
          }
        : {}),
      ...(query.search
        ? {
            OR: [
              { reportCode: { contains: query.search, mode: "insensitive" } },
              { description: { contains: query.search, mode: "insensitive" } },
              { locationLandmark: { contains: query.search, mode: "insensitive" } },
            ],
          }
        : {}),
    };
  }

  updateStatus(id: string, data: Prisma.ReportUpdateInput, tx: Prisma.TransactionClient = this.db) {
    return tx.report.update({ where: { id }, data, include: reportDetailInclude });
  }

  /** Status update that skips the expensive relation includes (fast path). */
  updateStatusSummary(
    id: string,
    data: Prisma.ReportUpdateInput,
    tx: Prisma.TransactionClient = this.db,
  ) {
    return tx.report.update({
      where: { id },
      data,
      select: { id: true, status: true, reporterUserId: true },
    });
  }

  addStatusHistory(
    data: Prisma.ReportStatusHistoryUncheckedCreateInput,
    tx: Prisma.TransactionClient = this.db,
  ) {
    return tx.reportStatusHistory.create({ data });
  }

  /**
   * Geospatial duplicate detection using the haversine formula on lat/lng.
   * Swap for PostGIS `ST_DWithin` once the geography column is enabled.
   */
  async findNearby(
    latitude: number,
    longitude: number,
    radiusMeters: number,
    windowHours: number,
  ): Promise<NearbyReport[]> {
    const since = new Date(Date.now() - windowHours * 60 * 60 * 1000);
    const rows = await this.db.$queryRaw<
      Array<{ id: string; report_code: string; distance_meters: number; submitted_at: Date }>
    >`
      SELECT q.id, q.report_code, q.submitted_at, q.distance_meters
      FROM (
        SELECT r.id,
               r.report_code,
               r.submitted_at,
               (6371000 * acos(
                 LEAST(1, GREATEST(-1,
                   cos(radians(${latitude})) * cos(radians(r.latitude::float8)) *
                   cos(radians(r.longitude::float8) - radians(${longitude})) +
                   sin(radians(${latitude})) * sin(radians(r.latitude::float8))
                 ))
               )) AS distance_meters
        FROM reports r
        WHERE r.deleted_at IS NULL
          AND r.status IN ('submitted', 'verified', 'assigned', 'in_progress')
          AND r.submitted_at >= ${since}
          AND r.latitude IS NOT NULL
          AND r.longitude IS NOT NULL
      ) AS q
      WHERE q.distance_meters <= ${radiusMeters}
      ORDER BY q.distance_meters ASC
      LIMIT 10
    `;

    return rows.map((row) => ({
      id: row.id,
      reportCode: row.report_code,
      distanceMeters: Number(row.distance_meters),
      submittedAt: row.submitted_at,
    }));
  }

  countByStatus(status: ReportStatus) {
    return this.db.report.count({ where: { status, deletedAt: null } });
  }

  findActiveRescuer(userId: string) {
    return this.db.user.findFirst({
      where: {
        id: userId,
        deletedAt: null,
        accountStatus: "active",
        role: { roleName: { in: ["rescuer", "admin"] } },
      },
      select: { id: true, firstName: true, lastName: true },
    });
  }

  createRescueOperation(
    data: Prisma.RescueOperationUncheckedCreateInput,
    tx: Prisma.TransactionClient = this.db,
  ) {
    return tx.rescueOperation.create({ data });
  }
}

export const reportsRepository = new ReportsRepository();
