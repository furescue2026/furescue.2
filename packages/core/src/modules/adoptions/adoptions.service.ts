import { prisma } from "../../db/prisma.ts";
import { writeAuditLog } from "../../shared/audit.ts";
import { requireActor, requireRole, isAdmin } from "../../shared/authz.ts";
import { ConflictError, ForbiddenError, NotFoundError } from "../../shared/errors.ts";
import { normalizePagination } from "../../shared/pagination.ts";
import type { Actor } from "../../shared/types.ts";
import { notificationsService } from "../notifications/notifications.service.ts";
import { AdoptionsRepository, adoptionsRepository } from "./adoptions.repository.ts";
import {
  ADOPTION_STATUS_TRANSITIONS,
  INTERVIEW_VENUE,
  OPEN_ADOPTION_STATUSES,
  type CreateAdoptionInput,
  type ListAdoptionsQuery,
  type ReviewAdoptionInput,
} from "./adoptions.types.ts";
import type { AdoptionStatus } from "../../generated/prisma/enums.ts";

function assertTransition(from: AdoptionStatus, to: AdoptionStatus): void {
  if (!ADOPTION_STATUS_TRANSITIONS[from].includes(to)) {
    throw new ConflictError(`Cannot move an adoption request from "${from}" to "${to}"`);
  }
}

export class AdoptionsService {
  constructor(private readonly repo: AdoptionsRepository = adoptionsRepository) {}

  async submit(input: CreateAdoptionInput, actor?: Actor) {
    const user = requireActor(actor);

    const animal = await prisma.animal.findFirst({
      where: { id: input.animalId, deletedAt: null },
      select: { id: true, animalCode: true, name: true, lifecycleStatus: true, listingStatus: true },
    });
    if (!animal) throw new NotFoundError("Animal");
    if (animal.listingStatus !== "published") throw new NotFoundError("Animal");
    if (!["available", "adoption_pending"].includes(animal.lifecycleStatus)) {
      throw new ConflictError("This animal is not currently open for adoption");
    }

    const existing = await this.repo.findOpenForAdopter(input.animalId, user.userId);
    if (existing) throw new ConflictError("You already have an open application for this animal");

    return prisma.$transaction(async (tx) => {
      const requestCode = await this.repo.nextRequestCode(tx);

      const created = await this.repo.create(
        {
          requestCode,
          animalId: input.animalId,
          adopterUserId: user.userId,
          housingType: input.housingType,
          isOwnedProperty: input.isOwnedProperty,
          hasFencedArea: input.hasFencedArea,
          householdMembers: input.householdMembers,
          hasOtherPets: input.hasOtherPets,
          otherPetsDetails: input.otherPetsDetails,
          priorPetExperience: input.priorPetExperience,
          reasonForAdopting: input.reasonForAdopting,
          validIdUrl: input.validIdUrl ?? "",
          homePhotoUrl: input.homePhotoUrl,
          receiptReferenceNo: input.receiptReferenceNo,
          status: "submitted",
        },
        tx,
      );

      await writeAuditLog(tx, {
        userId: user.userId,
        action: "submit_adoption_request",
        entityType: "adoption_request",
        entityId: created.id,
        newValue: { requestCode, animalCode: animal.animalCode, status: "submitted" },
      });

      await notificationsService.notifyAdmins(
        {
          notificationType: "adoption_status",
          title: "New adoption application",
          body: `${created.requestCode} · ${created.adopter.firstName} ${created.adopter.lastName} applied for ${animal.animalCode}${animal.name ? ` (${animal.name})` : ""}`.slice(
            0,
            255,
          ),
          referenceType: "adoption_request",
          referenceId: created.id,
        },
        tx,
      );

      return created;
    });
  }

  /**
   * Animals currently listed for adoption, with the caller's open application
   * (if any) so the resident app can avoid duplicate submissions.
   */
  async listAvailable(actor?: Actor) {
    const user = requireActor(actor);

    const animals = await prisma.animal.findMany({
      where: {
        deletedAt: null,
        listingStatus: "published",
        lifecycleStatus: { in: ["available", "adoption_pending"] },
      },
      orderBy: [{ intakeDate: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        animalCode: true,
        name: true,
        species: true,
        breedType: true,
        sex: true,
        estimatedAgeMonths: true,
        size: true,
        colorMarkings: true,
        temperament: true,
        description: true,
        primaryPhotoUrl: true,
        model3dUrl: true,
        model3dThumbnailUrl: true,
        weightKg: true,
        isNeutered: true,
        microchipNo: true,
        originType: true,
        intakeDate: true,
        createdAt: true,
        updatedAt: true,
        lifecycleStatus: true,
        listingStatus: true,
        media: {
          where: { mediaType: "photo" },
          orderBy: { sortOrder: "asc" },
          select: { fileUrl: true },
        },
        healthRecords: {
          orderBy: { recordDate: "desc" },
          select: {
            id: true,
            recordType: true,
            recordDate: true,
            diagnosis: true,
            treatment: true,
            medication: true,
            weightKg: true,
            followUpDate: true,
            remarks: true,
          },
        },
        vaccinations: {
          orderBy: { dateGiven: "desc" },
          select: {
            id: true,
            vaccineName: true,
            doseNumber: true,
            dateGiven: true,
            nextDueDate: true,
            status: true,
          },
        },
        heartRateLogs: {
          orderBy: { measuredAt: "desc" },
          select: {
            id: true,
            heartRateBpm: true,
            measurementContext: true,
            measuredAt: true,
            isFlagged: true,
            notes: true,
          },
        },
      },
    });

    const applications = animals.length
      ? await prisma.adoptionRequest.findMany({
          where: {
            adopterUserId: user.userId,
            animalId: { in: animals.map((animal) => animal.id) },
            status: { in: [...OPEN_ADOPTION_STATUSES] },
            deletedAt: null,
          },
          select: { id: true, animalId: true, requestCode: true, status: true },
        })
      : [];

    const byAnimal = new Map(applications.map((item) => [item.animalId, item]));

    return animals.map((animal) => {
      const application = byAnimal.get(animal.id);
      return {
        ...animal,
        application: application
          ? {
              id: application.id,
              requestCode: application.requestCode,
              status: application.status,
            }
          : null,
      };
    });
  }

  async list(query: ListAdoptionsQuery, actor?: Actor) {
    const user = requireActor(actor);
    // Community users only see their own applications.
    const scoped: ListAdoptionsQuery = isAdmin(actor)
      ? query
      : { ...query, adopterUserId: user.userId };

    return this.repo.list(scoped, normalizePagination(scoped));
  }

  /**
   * Read-only list for staff observers (rescuers). Unlike `list`, this is not
   * scoped to the caller's own applications, and it never mutates anything.
   */
  async listForStaff(query: ListAdoptionsQuery, actor?: Actor) {
    requireRole(actor, "admin", "rescuer");
    return this.repo.list(query, normalizePagination(query));
  }

  /** Every request for the admin console, fetched once without pagination. */
  async listAllForAdmin(actor?: Actor) {
    requireRole(actor, "admin");
    return this.repo.listAll();
  }

  /**
   * Status counts for the signed-in resident's profile banner. Uses a grouped
   * count instead of loading every application (and its followups) just to
   * tally stages.
   */
  async statusCountsForAdopter(actor?: Actor) {
    const user = requireActor(actor);
    const rows = await prisma.adoptionRequest.groupBy({
      by: ["status"],
      where: { adopterUserId: user.userId, deletedAt: null },
      _count: { _all: true },
    });
    return rows.map((row) => ({
      status: row.status,
      count: row._count._all,
    }));
  }

  /** Open application counts keyed by animal id (adoption animals page). */
  async openCountsByAnimal(actor?: Actor) {
    requireRole(actor, "admin");
    return this.repo.openCountsByAnimal();
  }

  async getById(id: string, actor?: Actor) {
    const user = requireActor(actor);
    const request = await this.repo.getById(id);
    if (!isAdmin(actor) && request.adopterUserId !== user.userId) {
      throw new ForbiddenError("You cannot view this application");
    }
    return request;
  }

  async review(id: string, input: ReviewAdoptionInput, actor?: Actor) {
    const admin = requireRole(actor, "admin");
    const current = await this.repo.getById(id);
    assertTransition(current.status, input.status);

    if (input.status === "interview_scheduled") {
      if (!input.interviewSchedule) {
        throw new ConflictError("An interview schedule is required");
      }
      if (input.interviewSchedule.getTime() <= Date.now()) {
        throw new ConflictError("The interview must be scheduled in the future");
      }
    }

    // Rule: one approved request per animal; close the rest with a notification.
    if (input.status === "approved") {
      if (!current.interviewSchedule) {
        throw new ConflictError("Schedule and complete the interview before approving");
      }
      if (current.interviewSchedule.getTime() > Date.now()) {
        throw new ConflictError("The interview has not taken place yet");
      }

      const active = await this.repo.findActiveForAnimal(current.animalId);
      const alreadyApproved = active.find(
        (request) => request.status === "approved" && request.id !== current.id,
      );
      if (alreadyApproved) {
        throw new ConflictError("Another application is already approved for this animal");
      }
    }

    return prisma.$transaction(async (tx) => {
      const updated = await this.repo.update(
        id,
        {
          status: input.status,
          reviewer: { connect: { id: admin.userId } },
          reviewedAt: new Date(),
          ...(input.decisionRemarks ? { decisionRemarks: input.decisionRemarks } : {}),
          ...(input.interviewSchedule ? { interviewSchedule: input.interviewSchedule } : {}),
        },
        tx,
      );

      if (input.status === "approved") {
        await tx.animal.update({
          where: { id: current.animalId },
          data: { lifecycleStatus: "adoption_pending" },
        });

        const others = (await this.repo.findActiveForAnimal(current.animalId)).filter(
          (request) => request.id !== current.id,
        );

        if (others.length > 0) {
          await this.repo.updateMany(
            others.map((request) => request.id),
            {
              status: "rejected",
              decisionRemarks: "Another applicant was approved for this animal",
              reviewedAt: new Date(),
            },
            tx,
          );

          for (const other of others) {
            await notificationsService.notify(
              {
                recipientUserId: other.adopterUserId,
                notificationType: "adoption_status",
                title: "Adoption application closed",
                body: `${other.requestCode}: another applicant was approved for this animal.`,
                referenceType: "adoption_request",
                referenceId: other.id,
              },
              tx,
            );
          }
        }
      }

      await notificationsService.notify(
        {
          recipientUserId: current.adopterUserId,
          notificationType: "adoption_status",
          title: `Adoption application ${input.status.replaceAll("_", " ")}`,
          body:
            input.decisionRemarks ??
            (input.status === "interview_scheduled" && input.interviewSchedule
              ? `Your interview for ${current.requestCode} is set for ${input.interviewSchedule.toLocaleString(
                  "en-PH",
                )} at the ${INTERVIEW_VENUE}.`
              : `Your application ${current.requestCode} is now ${input.status.replaceAll("_", " ")}.`),
          referenceType: "adoption_request",
          referenceId: id,
        },
        tx,
      );

      await writeAuditLog(tx, {
        userId: admin.userId,
        action: "review_adoption_request",
        entityType: "adoption_request",
        entityId: id,
        oldValue: { status: current.status },
        newValue: { status: input.status, remarks: input.decisionRemarks ?? null },
      });

      return updated;
    });
  }

  async complete(id: string, releaseDate: Date, decisionRemarks: string | undefined, actor?: Actor) {
    const admin = requireRole(actor, "admin");
    const current = await this.repo.getById(id);
    assertTransition(current.status, "completed");

    return prisma.$transaction(async (tx) => {
      const updated = await this.repo.update(
        id,
        { status: "completed", releaseDate, ...(decisionRemarks ? { decisionRemarks } : {}) },
        tx,
      );

      await tx.animal.update({
        where: { id: current.animalId },
        data: { lifecycleStatus: "adopted", adoptedDate: releaseDate, listingStatus: "archived" },
      });

      await notificationsService.notify(
        {
          recipientUserId: current.adopterUserId,
          notificationType: "adoption_status",
          title: "Adoption completed",
          body: `Congratulations! ${current.requestCode} is complete. Thank you for adopting.`,
          referenceType: "adoption_request",
          referenceId: id,
        },
        tx,
      );

      await writeAuditLog(tx, {
        userId: admin.userId,
        action: "complete_adoption",
        entityType: "adoption_request",
        entityId: id,
        newValue: { status: "completed", releaseDate: releaseDate.toISOString() },
      });

      return updated;
    });
  }

  async withdraw(id: string, actor?: Actor) {
    const user = requireActor(actor);
    const current = await this.repo.getById(id);
    if (current.adopterUserId !== user.userId) {
      throw new ForbiddenError("You can only withdraw your own application");
    }
    assertTransition(current.status, "withdrawn");

    return prisma.$transaction(async (tx) => {
      const updated = await this.repo.update(id, { status: "withdrawn" }, tx);
      await notificationsService.notifyAdmins(
        {
          notificationType: "adoption_status",
          title: "Application withdrawn",
          body: `${current.requestCode}: the applicant withdrew their application.`,
          referenceType: "adoption_request",
          referenceId: id,
        },
        tx,
      );
      await writeAuditLog(tx, {
        userId: user.userId,
        action: "withdraw_adoption_request",
        entityType: "adoption_request",
        entityId: id,
        oldValue: { status: current.status },
        newValue: { status: "withdrawn" },
      });
      return updated;
    });
  }

  async addFollowup(
    requestId: string,
    input: {
      followupDate: Date;
      method?: "in_app" | "phone" | "visit";
      animalCondition?: string;
      remarks?: string;
    },
    actor?: Actor,
  ) {
    const admin = requireRole(actor, "admin");
    const request = await this.repo.getById(requestId);

    if (!["approved", "completed"].includes(request.status)) {
      throw new ConflictError("Follow-ups are only available after approval");
    }

    const followup = await this.repo.createFollowup({
      requestId,
      followupDate: input.followupDate,
      method: input.method,
      animalCondition: input.animalCondition,
      remarks: input.remarks,
      conductedBy: admin.userId,
    });

    await notificationsService.notify({
      recipientUserId: request.adopterUserId,
      notificationType: "adoption_status",
      title: "Adoption follow-up recorded",
      body: `A follow-up for ${request.requestCode} was logged for ${input.followupDate.toLocaleDateString("en-PH")}.`,
      referenceType: "adoption_request",
      referenceId: requestId,
    });

    await writeAuditLog(prisma, {
      userId: admin.userId,
      action: "record_adoption_followup",
      entityType: "adoption_followup",
      entityId: followup.id,
      newValue: { requestId, followupDate: input.followupDate.toISOString() },
    });

    return followup;
  }

  async getCounts() {
    const [pending, approved, completed] = await prisma.$transaction([
      prisma.adoptionRequest.count({
        where: { status: { in: ["submitted", "under_review", "interview_scheduled"] }, deletedAt: null },
      }),
      prisma.adoptionRequest.count({ where: { status: "approved", deletedAt: null } }),
      prisma.adoptionRequest.count({ where: { status: "completed", deletedAt: null } }),
    ]);
    return { pending, approved, completed };
  }
}

export const adoptionsService = new AdoptionsService();
