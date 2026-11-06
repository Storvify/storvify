CREATE TABLE "book_outlines" (
	"book_id" uuid PRIMARY KEY NOT NULL,
	"status" text NOT NULL,
	"proposals" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"chosen" integer,
	"prompt_version" text,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "book_outlines_status_check" CHECK (status in ('drafting', 'choosing', 'chosen', 'failed'))
);
--> statement-breakpoint
ALTER TABLE "book_outlines" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "book_outlines" ADD CONSTRAINT "book_outlines_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE cascade ON UPDATE no action;