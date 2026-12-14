import type { ListingStatus } from "./animals";

/** Resident who submitted a community adoption post. */
export interface CommunityAuthor {
  id: string;
  firstName: string;
  lastName: string;
  profilePhotoUrl: string | null;
}

/** One photo attached to a feed post (the feed only reads photos). */
export interface CommunityPostMedia {
  id: string;
  mediaType: "photo" | "video";
  fileUrl: string;
  caption: string | null;
  sortOrder: number | null;
}

/**
 * An animal posted for adoption by a resident. Posts stay `pending_review`
 * until the City Vet team publishes them. This mirrors the lean
 * `communityFeedSelect` payload: only the fields the feed actually renders.
 */
export interface CommunityPost {
  id: string;
  animalCode: string;
  name: string | null;
  species: "dog" | "cat";
  breedType: string;
  sex: string;
  estimatedAgeMonths: number | null;
  size: string | null;
  colorMarkings: string | null;
  temperament: string | null;
  description: string | null;
  primaryPhotoUrl: string | null;
  /** Admin-generated 3D model for this post, if one exists. */
  model3dUrl: string | null;
  model3dThumbnailUrl: string | null;
  listingStatus: ListingStatus;
  createdAt: string;
  media: CommunityPostMedia[];
  postedBy: CommunityAuthor | null;
}

export interface CommunityFeed {
  items: CommunityPost[];
}

export type CommunitySpecies = "dog" | "cat";
export type CommunityBreed = "aspin" | "puspin" | "mixed" | "other";
export type CommunitySex = "male" | "female" | "unknown";
export type CommunitySize = "small" | "medium" | "large";

/** What a resident can submit from the app. */
export interface NewCommunityPost {
  name: string;
  species: CommunitySpecies;
  breedType: CommunityBreed;
  sex: CommunitySex;
  estimatedAgeMonths?: number;
  size?: CommunitySize;
  colorMarkings?: string;
  temperament?: string;
  description: string;
  /** Uploaded photo URLs, in display order. At most 4 per post. */
  photoUrls?: string[];
}

/** Maximum number of photos a resident can attach to one adoption post. */
export const MAX_COMMUNITY_PHOTOS = 4;

/** A local photo selected on the device, before it is uploaded. */
export interface CommunityPhotoUpload {
  uri: string;
  fileName?: string | null;
  mimeType?: string | null;
}
