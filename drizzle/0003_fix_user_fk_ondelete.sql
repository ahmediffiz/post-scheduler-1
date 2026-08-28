ALTER TABLE "tasks" DROP CONSTRAINT IF EXISTS "tasks_assigned_by_users_id_fk";
--> statement-breakpoint
ALTER TABLE "team_invites" DROP CONSTRAINT IF EXISTS "team_invites_invited_by_users_id_fk";
--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_assigned_by_users_id_fk" FOREIGN KEY ("assigned_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_invites" ADD CONSTRAINT "team_invites_invited_by_users_id_fk" FOREIGN KEY ("invited_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;