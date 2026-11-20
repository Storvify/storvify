CREATE TABLE "follow_up_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"follow_up_id" uuid NOT NULL,
	"book_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"reason" text NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "follow_up_reports_follow_up_user_key" UNIQUE("follow_up_id","user_id"),
	CONSTRAINT "follow_up_reports_reason_check" CHECK (reason in ('not_true', 'cant_remember', 'too_personal', 'other'))
);
--> statement-breakpoint
ALTER TABLE "follow_up_reports" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "topic_follow_ups" DROP CONSTRAINT "topic_follow_ups_status_check";--> statement-breakpoint
ALTER TABLE "follow_up_reports" ADD CONSTRAINT "follow_up_reports_follow_up_id_topic_follow_ups_id_fk" FOREIGN KEY ("follow_up_id") REFERENCES "public"."topic_follow_ups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follow_up_reports" ADD CONSTRAINT "follow_up_reports_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follow_up_reports" ADD CONSTRAINT "follow_up_reports_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "follow_up_reports_book_idx" ON "follow_up_reports" USING btree ("book_id");--> statement-breakpoint
ALTER TABLE "topic_follow_ups" ADD CONSTRAINT "topic_follow_ups_status_check" CHECK (status in ('open', 'answered', 'replaced', 'dismissed'));