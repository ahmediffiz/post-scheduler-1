/**
 * Post / per-platform publish status shared by the server and the
 * dashboard UI (no server imports here).
 */

export type PostPublishStatus = "published" | "partially_failed" | "failed";

/** Statuses for posts where at least one platform failed — what "Failed" counts and lists include. */
export const FAILED_POST_STATUSES = ["failed", "partially_failed"];

/** Statuses for posts that reached at least one platform. */
export const PUBLISHED_POST_STATUSES = ["published", "partially_failed"];

/** All succeeded → published, all failed → failed, otherwise partially failed. */
export function derivePostStatus(succeeded: number, total: number): PostPublishStatus {
  if (total > 0 && succeeded === total) return "published";
  if (succeeded === 0) return "failed";
  return "partially_failed";
}

export interface PlatformState {
  platform: string;
  status: "published" | "failed" | "pending";
  error?: string | null;
  externalUrl?: string | null;
  attemptedAt?: string | null;
}
