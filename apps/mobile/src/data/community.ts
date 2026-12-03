import type {
  CommunityPhotoUpload,
  CommunityPost,
  NewCommunityPost,
} from "@/domain/community";

/** Port for the resident community adoption feed. */
export interface CommunityDataSource {
  loadFeed(): Promise<CommunityPost[]>;
  createPost(input: NewCommunityPost): Promise<CommunityPost>;
  /** Edits one of the signed-in user's own posts; it returns to review. */
  updatePost(id: string, input: NewCommunityPost): Promise<CommunityPost>;
  /** Removes one of the signed-in user's own posts. */
  deletePost(id: string): Promise<void>;
  /** Uploads one local photo and returns its public URL. */
  uploadPhoto(photo: CommunityPhotoUpload): Promise<string>;
  /** The signed-in user, so the feed can mark their own submissions. */
  getCurrentUserId(): Promise<string | null>;
}
