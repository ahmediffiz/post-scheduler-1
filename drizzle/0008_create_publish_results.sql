CREATE TABLE "publish_results" (
	"id" serial PRIMARY KEY NOT NULL,
	"post_id" integer NOT NULL,
	"platform" varchar(50) NOT NULL,
	"status" varchar(20) NOT NULL,
	"error" text,
	"external_id" varchar(255),
	"external_url" text,
	"attempted_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "publish_results" ADD CONSTRAINT "publish_results_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "publish_results_post_platform_idx" ON "publish_results" USING btree ("post_id","platform","attempted_at");--> statement-breakpoint
-- Posts that published somewhere but recorded failures elsewhere were
-- previously stored as "published"; mark them as partially failed.
UPDATE "posts" SET "status" = 'partially_failed' WHERE "status" = 'published' AND "publish_error" IS NOT NULL AND "publish_error" <> '';
