CREATE TABLE "story_bibles" (
	"book_id" uuid PRIMARY KEY NOT NULL,
	"status" text NOT NULL,
	"prompt_version" text,
	"error" text,
	"approved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "story_bibles_status_check" CHECK (status in ('extracting', 'review', 'approved', 'failed'))
);
--> statement-breakpoint
ALTER TABLE "story_bibles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "story_facts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"book_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"value" text NOT NULL,
	"detail" text,
	"quote" text NOT NULL,
	"source_message_ids" uuid[] NOT NULL,
	"supported" boolean NOT NULL,
	"edited_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "story_facts_kind_check" CHECK (kind in ('person', 'place', 'time', 'event', 'quote')),
	CONSTRAINT "story_facts_sources_check" CHECK (cardinality("story_facts"."source_message_ids") > 0)
);
--> statement-breakpoint
ALTER TABLE "story_facts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "story_bibles" ADD CONSTRAINT "story_bibles_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "story_facts" ADD CONSTRAINT "story_facts_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "story_facts_book_id_idx" ON "story_facts" USING btree ("book_id");