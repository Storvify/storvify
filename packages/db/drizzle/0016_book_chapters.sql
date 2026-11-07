CREATE TABLE "book_chapters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"book_id" uuid NOT NULL,
	"index" integer NOT NULL,
	"title" text NOT NULL,
	"content" jsonb NOT NULL,
	"issues" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"word_count" integer NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"prompt_version" text NOT NULL,
	"locked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "book_chapters_book_index_unique" UNIQUE("book_id","index")
);
--> statement-breakpoint
ALTER TABLE "book_chapters" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "book_writings" (
	"book_id" uuid PRIMARY KEY NOT NULL,
	"status" text NOT NULL,
	"brief" jsonb,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "book_writings_status_check" CHECK (status in ('writing', 'written', 'failed'))
);
--> statement-breakpoint
ALTER TABLE "book_writings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "book_chapters" ADD CONSTRAINT "book_chapters_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "book_writings" ADD CONSTRAINT "book_writings_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE cascade ON UPDATE no action;