CREATE TABLE "interview_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"topic_key" text NOT NULL,
	"content" text,
	"audio_path" text,
	"audio_duration_ms" integer,
	"audio_deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "interview_messages_content_or_audio_check" CHECK ("interview_messages"."content" is not null or "interview_messages"."audio_path" is not null)
);
--> statement-breakpoint
ALTER TABLE "interview_messages" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "interview_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"book_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "interview_sessions_bookId_unique" UNIQUE("book_id")
);
--> statement-breakpoint
ALTER TABLE "interview_sessions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "interview_messages" ADD CONSTRAINT "interview_messages_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interview_sessions" ADD CONSTRAINT "interview_sessions_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "interview_messages_session_id_idx" ON "interview_messages" USING btree ("session_id");--> statement-breakpoint
CREATE INDEX "interview_messages_audio_path_idx" ON "interview_messages" USING btree ("audio_path");--> statement-breakpoint
-- Håndskrevet: bucket'en tager kun imod lyd og højst 25 MB pr. fil, samme
-- grænser som api'en (packages/shared/src/interview.ts).
update storage.buckets
set file_size_limit = 26214400,
    allowed_mime_types = array['audio/webm', 'audio/mp4', 'audio/ogg']
where id = 'audio';
