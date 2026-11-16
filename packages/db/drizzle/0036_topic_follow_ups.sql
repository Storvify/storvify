CREATE TABLE "topic_follow_ups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"book_id" uuid NOT NULL,
	"topic_key" text NOT NULL,
	"kind" text NOT NULL,
	"text" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"prompt_version" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "topic_follow_ups_kind_check" CHECK (kind in ('deeper', 'new_angle')),
	CONSTRAINT "topic_follow_ups_status_check" CHECK (status in ('open', 'answered', 'replaced'))
);
--> statement-breakpoint
ALTER TABLE "topic_follow_ups" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "interview_messages" ADD COLUMN "follow_up_id" uuid;--> statement-breakpoint
ALTER TABLE "topic_follow_ups" ADD CONSTRAINT "topic_follow_ups_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "topic_follow_ups_book_topic_idx" ON "topic_follow_ups" USING btree ("book_id","topic_key");--> statement-breakpoint
ALTER TABLE "interview_messages" ADD CONSTRAINT "interview_messages_follow_up_id_topic_follow_ups_id_fk" FOREIGN KEY ("follow_up_id") REFERENCES "public"."topic_follow_ups"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "interview_messages_follow_up_id_idx" ON "interview_messages" USING btree ("follow_up_id");