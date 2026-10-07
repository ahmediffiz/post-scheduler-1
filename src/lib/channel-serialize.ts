import { channels } from "@/db/schema";

/**
 * A channel row safe to send to the browser: drops access/refresh tokens and
 * `metadata`, which holds Page access tokens and webhook secrets.
 */
export function toPublicChannel(channel: typeof channels.$inferSelect) {
  const { accessToken, refreshToken, tokenExpiresAt, metadata, ...rest } = channel;
  return rest;
}
