import {
  pgTable,
  serial,
  text,
  varchar,
  timestamp,
  integer,
  boolean,
  jsonb,
  index,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  firstName: varchar("first_name", { length: 100 }).notNull(),
  lastName: varchar("last_name", { length: 100 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  company: varchar("company", { length: 255 }),
  avatarUrl: text("avatar_url"),
  plan: varchar("plan", { length: 50 }).default("starter").notNull(),
  role: varchar("role", { length: 20 }).default("admin").notNull(),
  // Payment-provider IDs. Column names are legacy (Lemon Squeezy); they now hold
  // Paddle ids (ctm_… / sub_…) so no migration is needed. Same for the ls_*
  // columns on subscriptions and invoices below.
  lsCustomerId: varchar("ls_customer_id", { length: 255 }),
  lsSubscriptionId: varchar("ls_subscription_id", { length: 255 }),
  billingCycleEnd: timestamp("billing_cycle_end"),
  // Referral
  referralCode: varchar("referral_code", { length: 20 }),
  referredBy: integer("referred_by"),
  // IANA timezone (e.g. "Asia/Karachi") used to interpret/display schedule times.
  // scheduled_at itself is always stored in UTC.
  // Set when the user clicks the verification link (or signs in via a provider that verified it).
  emailVerifiedAt: timestamp("email_verified_at"),
  timezone: varchar("timezone", { length: 64 }).default("UTC").notNull(),
  // Notification preferences — { postPublished, postFailed, weeklySummary }
  notificationPrefs: jsonb("notification_prefs")
    .$type<{ postPublished: boolean; postFailed: boolean; weeklySummary: boolean }>()
    .default({ postPublished: true, postFailed: true, weeklySummary: false })
    .notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const sessions = pgTable("sessions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  token: varchar("token", { length: 255 }).notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const channels = pgTable("channels", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  platform: varchar("platform", { length: 50 }).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  handle: varchar("handle", { length: 255 }).notNull(),
  avatarUrl: text("avatar_url"),
  connected: boolean("connected").default(true).notNull(),
  followers: integer("followers").default(0).notNull(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  tokenExpiresAt: timestamp("token_expires_at"),
  // Set when a refresh fails in a way the user has to resolve (revoked access,
  // a token that expired before anything could renew it). The dashboard shows
  // a reconnect prompt instead of letting the next scheduled post fail.
  needsReconnect: boolean("needs_reconnect").default(false).notNull(),
  lastRefreshAt: timestamp("last_refresh_at"),
  lastRefreshError: text("last_refresh_error"),
  platformUserId: varchar("platform_user_id", { length: 255 }),
  // Platform-specific extras that don't fit the generic columns above, e.g.
  // { pageId, pageAccessToken } for Facebook, { igUserId } for Instagram,
  // { guildId } for Discord, { boardId } for Pinterest, { subreddit } for Reddit.
  metadata: jsonb("metadata").$type<Record<string, string>>().default({}).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type PlatformOptions = { pinterest?: { boardId?: string } };

export const posts = pgTable("posts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  status: varchar("status", { length: 20 }).notNull().default("draft"),
  // Statuses: draft, pending_approval, approved, scheduled, published,
  // partially_failed, failed, rejected
  scheduledAt: timestamp("scheduled_at"),
  publishedAt: timestamp("published_at"),
  platforms: jsonb("platforms").$type<string[]>().default([]).notNull(),
  mediaUrls: jsonb("media_urls").$type<string[]>().default([]).notNull(),
  publishedIds: jsonb("published_ids").$type<Record<string, string>>().default({}).notNull(),
  // Per-platform publish settings chosen at compose time, keyed by platform,
  // e.g. { pinterest: { boardId } }.
  platformOptions: jsonb("platform_options").$type<PlatformOptions>().default({}).notNull(),
  publishError: text("publish_error"),
  queueOrder: integer("queue_order").default(0).notNull(),
  // Phase 3 fields
  categoryId: integer("category_id"),
  templateId: integer("template_id"),
  // Evergreen recycling
  isEvergreen: boolean("is_evergreen").default(false).notNull(),
  evergreenInterval: integer("evergreen_interval_days"),
  lastRecycledAt: timestamp("last_recycled_at"),
  // Approval workflow
  approvalStatus: varchar("approval_status", { length: 20 }),
  approvedBy: integer("approved_by"),
  approvalNote: text("approval_note"),
  // Collaboration
  lastEditedBy: integer("last_edited_by"),
  // Metrics
  likes: integer("likes").default(0).notNull(),
  comments: integer("comments").default(0).notNull(),
  shares: integer("shares").default(0).notNull(),
  impressions: integer("impressions").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Evergreen recycling rules — republish a published post to selected
// channels on a repeating interval.
// One row per platform per publish attempt. The latest row for each of a
// post's platforms is that platform's current state, and the post's status
// (published / partially_failed / failed) is derived from those rows.
export const publishResults = pgTable("publish_results", {
  id: serial("id").primaryKey(),
  postId: integer("post_id").notNull().references(() => posts.id, { onDelete: "cascade" }),
  platform: varchar("platform", { length: 50 }).notNull(),
  // published | failed
  status: varchar("status", { length: 20 }).notNull(),
  // The platform's own error text, sanitized of tokens and URL query strings.
  error: text("error"),
  externalId: varchar("external_id", { length: 255 }),
  externalUrl: text("external_url"),
  attemptedAt: timestamp("attempted_at").defaultNow().notNull(),
}, (t) => [index("publish_results_post_platform_idx").on(t.postId, t.platform, t.attemptedAt)]);

export const automations = pgTable("automations", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  postId: integer("post_id").notNull().references(() => posts.id, { onDelete: "cascade" }),
  platforms: jsonb("platforms").$type<string[]>().default([]).notNull(),
  intervalDays: integer("interval_days").notNull(),
  enabled: boolean("enabled").default(true).notNull(),
  lastRunAt: timestamp("last_run_at"),
  nextRunAt: timestamp("next_run_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const mediaFiles = pgTable("media_files", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  fileName: varchar("file_name", { length: 255 }).notNull(),
  mimeType: varchar("mime_type", { length: 100 }).notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  url: text("url").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const oauthStates = pgTable("oauth_states", {
  id: serial("id").primaryKey(),
  state: varchar("state", { length: 255 }).notNull().unique(),
  codeVerifier: text("code_verifier").notNull(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  platform: varchar("platform", { length: 50 }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const hashtagGroups = pgTable("hashtag_groups", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 100 }).notNull(),
  hashtags: jsonb("hashtags").$type<string[]>().default([]).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Post categories / campaigns
export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 100 }).notNull(),
  color: varchar("color", { length: 7 }).default("#8b5cf6").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Reusable post templates
export const templates = pgTable("templates", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 100 }).notNull(),
  content: text("content").notNull(),
  platforms: jsonb("platforms").$type<string[]>().default([]).notNull(),
  categoryId: integer("category_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Pre-defined posting time slots
export const timeSlots = pgTable("time_slots", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 100 }).notNull(),
  // Days of week: 0=Sun, 1=Mon, ..., 6=Sat
  days: jsonb("days").$type<number[]>().default([1, 2, 3, 4, 5]).notNull(),
  // Time in "HH:MM" format
  time: varchar("time", { length: 5 }).notNull(),
  platforms: jsonb("platforms").$type<string[]>().default([]).notNull(),
  enabled: boolean("enabled").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// RSS feed sources for auto-posting
export const rssFeeds = pgTable("rss_feeds", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 255 }).notNull(),
  url: text("url").notNull(),
  platforms: jsonb("platforms").$type<string[]>().default([]).notNull(),
  categoryId: integer("category_id"),
  autoPublish: boolean("auto_publish").default(false).notNull(),
  lastFetchedAt: timestamp("last_fetched_at"),
  enabled: boolean("enabled").default(true).notNull(),
  // Template for converting RSS items to posts
  template: text("template").default("{{title}}\n\n{{link}}").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const analyticsDaily = pgTable("analytics_daily", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  date: timestamp("date").notNull(),
  platform: varchar("platform", { length: 50 }).notNull(),
  followers: integer("followers").default(0).notNull(),
  impressions: integer("impressions").default(0).notNull(),
  engagement: integer("engagement").default(0).notNull(),
  clicks: integer("clicks").default(0).notNull(),
  shares: integer("shares").default(0).notNull(),
  saves: integer("saves").default(0).notNull(),
  profileVisits: integer("profile_visits").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Competitor tracking
export const competitors = pgTable("competitors", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  platform: varchar("platform", { length: 50 }).notNull(),
  handle: varchar("handle", { length: 255 }).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  followers: integer("followers").default(0).notNull(),
  avgLikes: integer("avg_likes").default(0).notNull(),
  avgComments: integer("avg_comments").default(0).notNull(),
  postFrequency: varchar("post_frequency", { length: 50 }),
  lastCheckedAt: timestamp("last_checked_at"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Sentiment analysis results
export const sentimentLogs = pgTable("sentiment_logs", {
  id: serial("id").primaryKey(),
  postId: integer("post_id").references(() => posts.id, { onDelete: "cascade" }),
  platform: varchar("platform", { length: 50 }).notNull(),
  positive: integer("positive").default(0).notNull(),
  negative: integer("negative").default(0).notNull(),
  neutral: integer("neutral").default(0).notNull(),
  overallScore: integer("overall_score").default(0).notNull(),
  topKeywords: jsonb("top_keywords").$type<string[]>().default([]).notNull(),
  analyzedAt: timestamp("analyzed_at").defaultNow().notNull(),
});

// Saved/exported reports
export const reports = pgTable("reports", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 255 }).notNull(),
  type: varchar("type", { length: 20 }).notNull(),
  dateFrom: timestamp("date_from").notNull(),
  dateTo: timestamp("date_to").notNull(),
  platforms: jsonb("platforms").$type<string[]>().default([]).notNull(),
  data: jsonb("data").$type<Record<string, unknown>>().default({}).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ── Phase 5: Team & Collaboration ──

// Workspaces (multi-brand / multi-client)
export const workspaces = pgTable("workspaces", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  slug: varchar("slug", { length: 100 }).notNull().unique(),
  ownerId: integer("owner_id").references(() => users.id, { onDelete: "cascade" }),
  avatarUrl: text("avatar_url"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Team members within a workspace
export const teamMembers = pgTable("team_members", {
  id: serial("id").primaryKey(),
  workspaceId: integer("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  role: varchar("role", { length: 20 }).default("member").notNull(), // admin | editor | viewer
  joinedAt: timestamp("joined_at").defaultNow().notNull(),
});

// Pending team invites
export const teamInvites = pgTable("team_invites", {
  id: serial("id").primaryKey(),
  workspaceId: integer("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  email: varchar("email", { length: 255 }).notNull(),
  role: varchar("role", { length: 20 }).default("member").notNull(),
  invitedBy: integer("invited_by").references(() => users.id, { onDelete: "set null" }),
  token: varchar("token", { length: 255 }).notNull().unique(),
  status: varchar("status", { length: 20 }).default("pending").notNull(), // pending | accepted | expired
  createdAt: timestamp("created_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at").notNull(),
});

// Activity log
export const activityLog = pgTable("activity_log", {
  id: serial("id").primaryKey(),
  workspaceId: integer("workspace_id"),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  action: varchar("action", { length: 50 }).notNull(),
  entityType: varchar("entity_type", { length: 30 }).notNull(), // post | channel | member | workspace
  entityId: integer("entity_id"),
  details: text("details"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Comments on posts
export const postComments = pgTable("post_comments", {
  id: serial("id").primaryKey(),
  postId: integer("post_id").notNull().references(() => posts.id, { onDelete: "cascade" }),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// In-app notifications
export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  type: varchar("type", { length: 30 }).notNull(), // invite | approval | comment | publish | mention
  title: varchar("title", { length: 255 }).notNull(),
  message: text("message"),
  linkUrl: varchar("link_url", { length: 500 }),
  read: boolean("read").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Task assignments
export const tasks = pgTable("tasks", {
  id: serial("id").primaryKey(),
  workspaceId: integer("workspace_id"),
  postId: integer("post_id").references(() => posts.id, { onDelete: "cascade" }),
  assignedTo: integer("assigned_to").notNull().references(() => users.id, { onDelete: "cascade" }),
  assignedBy: integer("assigned_by").references(() => users.id, { onDelete: "set null" }),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  status: varchar("status", { length: 20 }).default("todo").notNull(), // todo | in_progress | done
  dueDate: timestamp("due_date"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ── Phase 6: Integrations & API ──

// Public API keys
export const apiKeys = pgTable("api_keys", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 100 }).notNull(),
  keyHash: varchar("key_hash", { length: 255 }).notNull(),
  keyPrefix: varchar("key_prefix", { length: 12 }).notNull(), // first 8 chars for display
  scopes: jsonb("scopes").$type<string[]>().default(["posts:read", "posts:write"]).notNull(),
  lastUsedAt: timestamp("last_used_at"),
  expiresAt: timestamp("expires_at"),
  revoked: boolean("revoked").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Webhook endpoints
export const webhooks = pgTable("webhooks", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  events: jsonb("events").$type<string[]>().default(["post.published"]).notNull(),
  secret: varchar("secret", { length: 255 }).notNull(),
  enabled: boolean("enabled").default(true).notNull(),
  lastTriggeredAt: timestamp("last_triggered_at"),
  failCount: integer("fail_count").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Webhook delivery log
export const webhookLogs = pgTable("webhook_logs", {
  id: serial("id").primaryKey(),
  webhookId: integer("webhook_id").notNull().references(() => webhooks.id, { onDelete: "cascade" }),
  event: varchar("event", { length: 50 }).notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().default({}).notNull(),
  responseStatus: integer("response_status"),
  responseBody: text("response_body"),
  success: boolean("success").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ── Phase 7: Business & Monetization ──

// Subscription / billing history
export const subscriptions = pgTable("subscriptions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  plan: varchar("plan", { length: 50 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("active"), // active | canceled | past_due | trialing | on_trial | paused | expired
  priceMonthly: integer("price_monthly").notNull(), // in cents
  lsSubscriptionId: varchar("ls_subscription_id", { length: 255 }),
  lsOrderId: varchar("ls_order_id", { length: 255 }),
  lsVariantId: varchar("ls_variant_id", { length: 255 }),
  currentPeriodStart: timestamp("current_period_start"),
  currentPeriodEnd: timestamp("current_period_end"),
  canceledAt: timestamp("canceled_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Invoices
export const invoices = pgTable("invoices", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  lsInvoiceId: varchar("ls_invoice_id", { length: 255 }),
  amount: integer("amount").notNull(), // in cents
  currency: varchar("currency", { length: 3 }).default("usd").notNull(),
  status: varchar("status", { length: 20 }).notNull().default("paid"), // paid | open | void | draft
  pdfUrl: text("pdf_url"),
  periodStart: timestamp("period_start"),
  periodEnd: timestamp("period_end"),
  paidAt: timestamp("paid_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Usage tracking per billing cycle
export const usageRecords = pgTable("usage_records", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  period: varchar("period", { length: 7 }).notNull(), // YYYY-MM
  postsCount: integer("posts_count").default(0).notNull(),
  aiImagesCount: integer("ai_images_count").default(0).notNull(),
  aiVideosCount: integer("ai_videos_count").default(0).notNull(),
  channelsCount: integer("channels_count").default(0).notNull(),
  apiCallsCount: integer("api_calls_count").default(0).notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Referral / affiliate tracking
export const referrals = pgTable("referrals", {
  id: serial("id").primaryKey(),
  referrerId: integer("referrer_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  referredUserId: integer("referred_user_id").references(() => users.id, { onDelete: "set null" }),
  referredEmail: varchar("referred_email", { length: 255 }).notNull(),
  status: varchar("status", { length: 20 }).default("pending").notNull(), // pending | signed_up | subscribed | paid_out
  commissionCents: integer("commission_cents").default(0).notNull(),
  paidOut: boolean("paid_out").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Single-use, hashed tokens for email verification and password reset
export const authTokens = pgTable("auth_tokens", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  type: varchar("type", { length: 20 }).notNull(), // verify_email | reset_password
  tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(), // sha256 of the emailed token
  expiresAt: timestamp("expires_at").notNull(),
  usedAt: timestamp("used_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
