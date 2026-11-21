ALTER TABLE "follow_up_reports" ADD COLUMN "verdict" text;--> statement-breakpoint
ALTER TABLE "follow_up_reports" ADD COLUMN "reviewed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "follow_up_reports" ADD COLUMN "reviewed_by" uuid;--> statement-breakpoint
ALTER TABLE "follow_up_reports" ADD CONSTRAINT "follow_up_reports_reviewed_by_profiles_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follow_up_reports" ADD CONSTRAINT "follow_up_reports_verdict_check" CHECK (verdict in ('reasonable', 'not_reasonable'));