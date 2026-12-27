CREATE TABLE "chapter_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chapter_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"reason" text NOT NULL,
	"text" text NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"verdict" text,
	"reviewed_at" timestamp with time zone,
	"reviewed_by" uuid,
	CONSTRAINT "chapter_reports_reason_check" CHECK (reason in ('not_said', 'offensive', 'harms_person', 'other')),
	CONSTRAINT "chapter_reports_verdict_check" CHECK (verdict in ('reasonable', 'not_reasonable'))
);
--> statement-breakpoint
ALTER TABLE "chapter_reports" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "admin_actions" DROP CONSTRAINT "admin_actions_target_type_check";--> statement-breakpoint
ALTER TABLE "chapter_requests" ADD COLUMN "not_said" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "chapter_reports" ADD CONSTRAINT "chapter_reports_chapter_id_book_chapters_id_fk" FOREIGN KEY ("chapter_id") REFERENCES "public"."book_chapters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chapter_reports" ADD CONSTRAINT "chapter_reports_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chapter_reports" ADD CONSTRAINT "chapter_reports_reviewed_by_profiles_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "chapter_reports_chapter_idx" ON "chapter_reports" USING btree ("chapter_id");--> statement-breakpoint
CREATE INDEX "chapter_reports_user_idx" ON "chapter_reports" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "chapter_reports_created_at_idx" ON "chapter_reports" USING btree ("created_at");--> statement-breakpoint
ALTER TABLE "admin_actions" ADD CONSTRAINT "admin_actions_target_type_check" CHECK (target_type in ('gift_card', 'customer', 'refund', 'support_thread', 'feedback', 'question', 'follow_up_report', 'chapter_report', 'follow_up_thresholds'));