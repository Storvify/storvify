CREATE TABLE "chapter_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chapter_id" uuid NOT NULL,
	"input" text NOT NULL,
	"wish" text,
	"audio_path" text,
	"audio_duration_ms" integer,
	"status" text DEFAULT 'pending' NOT NULL,
	"action" text,
	"paragraphs" jsonb,
	"issues" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"base_version" integer NOT NULL,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chapter_requests_input_check" CHECK (input in ('text', 'audio')),
	CONSTRAINT "chapter_requests_status_check" CHECK (status in ('pending', 'proposed', 'kept', 'discarded', 'unclear', 'failed')),
	CONSTRAINT "chapter_requests_action_check" CHECK (action in ('shorten', 'expand', 'tone', 'facts'))
);
--> statement-breakpoint
ALTER TABLE "chapter_requests" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "chapter_requests" ADD CONSTRAINT "chapter_requests_chapter_id_book_chapters_id_fk" FOREIGN KEY ("chapter_id") REFERENCES "public"."book_chapters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "chapter_requests_open_unique" ON "chapter_requests" USING btree ("chapter_id") WHERE status in ('pending', 'proposed');