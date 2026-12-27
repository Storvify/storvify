CREATE TABLE "book_handovers" (
	"book_id" uuid PRIMARY KEY NOT NULL,
	"to_user_id" uuid NOT NULL,
	"consent_version" text NOT NULL,
	"accepted_at" timestamp with time zone,
	"declined_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "book_handovers_one_answer_check" CHECK ("book_handovers"."accepted_at" is null or "book_handovers"."declined_at" is null)
);
--> statement-breakpoint
ALTER TABLE "book_handovers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "books" ADD COLUMN "handed_over_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "book_handovers" ADD CONSTRAINT "book_handovers_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "book_handovers" ADD CONSTRAINT "book_handovers_to_user_id_profiles_id_fk" FOREIGN KEY ("to_user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "book_handovers_to_user_id_idx" ON "book_handovers" USING btree ("to_user_id");