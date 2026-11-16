CREATE TABLE "chapter_audio" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chapter_id" uuid NOT NULL,
	"book_id" uuid NOT NULL,
	"voice" text NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"storage_path" text,
	"duration_ms" integer DEFAULT 0 NOT NULL,
	"words" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chapter_audio_chapterId_unique" UNIQUE("chapter_id"),
	CONSTRAINT "chapter_audio_voice_check" CHECK (voice in ('own', 'ida', 'mads')),
	CONSTRAINT "chapter_audio_status_check" CHECK (status in ('queued', 'ready', 'failed'))
);
--> statement-breakpoint
ALTER TABLE "chapter_audio" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "books" ADD COLUMN "stock_voice" text;--> statement-breakpoint
ALTER TABLE "chapter_audio" ADD CONSTRAINT "chapter_audio_chapter_id_book_chapters_id_fk" FOREIGN KEY ("chapter_id") REFERENCES "public"."book_chapters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chapter_audio" ADD CONSTRAINT "chapter_audio_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "chapter_audio_book_id_idx" ON "chapter_audio" USING btree ("book_id");--> statement-breakpoint
ALTER TABLE "books" ADD CONSTRAINT "books_stock_voice_check" CHECK (stock_voice in ('ida', 'mads'));