import type { Prisma } from "../../generated/prisma/client.ts";
import type {
  AnimalSize,
  BreedType,
  LifecycleStatus,
  ListingStatus,
  OriginType,
  Sex,
  Species,
} from "../../generated/prisma/enums.ts";

export const ANIMAL_LIFECYCLE_TRANSITIONS: Record<LifecycleStatus, readonly LifecycleStatus[]> = {
  reported: ["rescued", "under_care", "returned_to_owner", "deceased"],
  rescued: ["under_care", "returned_to_owner", "deceased"],
  under_care: ["available", "adoption_pending", "returned_to_owner", "deceased"],
  available: ["adoption_pending", "under_care", "deceased"],
  adoption_pending: ["adopted", "available", "under_care"],
  adopted: [],
  returned_to_owner: [],
  deceased: [],
};

export const animalDetailInclude = {
  media: { orderBy: { sortOrder: "asc" } },
  sourceReport: {
    select: {
      id: true,
      reportCode: true,
      status: true,
      statusHistory: {
        orderBy: { changedAt: "desc" },
        take: 10,
        select: {
          id: true,
          oldStatus: true,
          newStatus: true,
          remarks: true,
          changedAt: true,
        },
      },
    },
  },
  postedBy: {
    select: { id: true, firstName: true, lastName: true, profilePhotoUrl: true },
  },
  healthRecords: { orderBy: { recordDate: "desc" }, take: 10 },
  vaccinations: { orderBy: { dateGiven: "desc" }, take: 10 },
  heartRateLogs: { orderBy: { measuredAt: "desc" }, take: 1 },
} satisfies Prisma.AnimalInclude;

export type AnimalDetail = Prisma.AnimalGetPayload<{ include: typeof animalDetailInclude }>;

/** Lean animal row for the admin adoptions console (counts instead of rows). */
export const adoptionAnimalSelect = {
  id: true,
  animalCode: true,
  name: true,
  species: true,
  breedType: true,
  sex: true,
  estimatedAgeMonths: true,
  weightKg: true,
  size: true,
  colorMarkings: true,
  temperament: true,
  description: true,
  isNeutered: true,
  microchipNo: true,
  originType: true,
  intakeDate: true,
  primaryPhotoUrl: true,
  lifecycleStatus: true,
  listingStatus: true,
  adoptedDate: true,
  media: {
    where: { mediaType: "photo" },
    orderBy: { sortOrder: "asc" },
    take: 1,
    select: { fileUrl: true },
  },
  _count: {
    select: { healthRecords: true, vaccinations: true, heartRateLogs: true },
  },
} satisfies Prisma.AnimalSelect;

export type AdoptionAnimalSummary = Prisma.AnimalGetPayload<{
  select: typeof adoptionAnimalSelect;
}>;

/**
 * Community feed card. Only the fields the feed renders are read: no health
 * history, vaccinations, heart-rate logs, or source-report timeline, which the
 * feed never displays but `animalDetailInclude` would otherwise load.
 */
export const communityFeedSelect = {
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
  listingStatus: true,
  createdAt: true,
  media: {
    where: { mediaType: "photo" },
    orderBy: { sortOrder: "asc" },
    take: 4,
    select: {
      id: true,
      mediaType: true,
      fileUrl: true,
      caption: true,
      sortOrder: true,
    },
  },
  postedBy: {
    select: { id: true, firstName: true, lastName: true, profilePhotoUrl: true },
  },
} satisfies Prisma.AnimalSelect;

export type CommunityFeedPost = Prisma.AnimalGetPayload<{
  select: typeof communityFeedSelect;
}>;

export interface CreateAnimalInput {
  name?: string;
  species: Species;
  breedType: BreedType;
  sex: Sex;
  estimatedAgeMonths?: number;
  size?: AnimalSize;
  colorMarkings?: string;
  temperament?: string;
  weightKg?: number;
  isNeutered?: boolean;
  microchipNo?: string;
  originType: OriginType;
  sourceReportId?: string;
  listingStatus?: ListingStatus;
  intakeDate?: Date;
  description?: string;
  media?: Array<{ mediaType: "photo" | "video"; fileUrl: string; caption?: string; sortOrder?: number }>;
}

export interface UpdateAnimalInput {
  name?: string;
  breedType?: BreedType;
  sex?: Sex;
  estimatedAgeMonths?: number;
  size?: AnimalSize;
  colorMarkings?: string;
  temperament?: string;
  weightKg?: number;
  isNeutered?: boolean;
  microchipNo?: string;
  primaryPhotoUrl?: string;
  model3dUrl?: string;
  model3dThumbnailUrl?: string;
  description?: string;
  listingStatus?: ListingStatus;
  media?: Array<{ mediaType: "photo" | "video"; fileUrl: string; caption?: string; sortOrder?: number }>;
}

export interface ListAnimalsQuery {
  page?: number;
  pageSize?: number;
  species?: Species;
  sex?: Sex;
  size?: AnimalSize;
  lifecycleStatus?: LifecycleStatus;
  listingStatus?: ListingStatus;
  originType?: OriginType;
  postedByUserId?: string;
  search?: string;
  availableOnly?: boolean;
}
