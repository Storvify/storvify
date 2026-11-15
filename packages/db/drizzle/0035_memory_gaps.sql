CREATE TABLE "memory_gaps" (
	"book_id" uuid PRIMARY KEY NOT NULL,
	"status" text NOT NULL,
	"questions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"prompt_version" text,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "memory_gaps_status_check" CHECK (status in ('finding', 'ready', 'failed'))
);
--> statement-breakpoint
ALTER TABLE "memory_gaps" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "memory_gaps" ADD CONSTRAINT "memory_gaps_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE cascade ON UPDATE no action;