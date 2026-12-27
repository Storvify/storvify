CREATE TABLE "book_payers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"book_id" uuid NOT NULL,
	"invited_by" uuid NOT NULL,
	"email" text,
	"token" text NOT NULL,
	"pages" integer NOT NULL,
	"payer_id" uuid,
	"declined_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "book_payers_token_unique" UNIQUE("token")
);
--> statement-breakpoint
ALTER TABLE "book_payers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "book_payers" ADD CONSTRAINT "book_payers_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "book_payers" ADD CONSTRAINT "book_payers_invited_by_profiles_id_fk" FOREIGN KEY ("invited_by") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "book_payers" ADD CONSTRAINT "book_payers_payer_id_profiles_id_fk" FOREIGN KEY ("payer_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "book_payers_open_key" ON "book_payers" USING btree ("book_id") WHERE "book_payers"."closed_at" is null;--> statement-breakpoint
CREATE INDEX "book_payers_payer_id_idx" ON "book_payers" USING btree ("payer_id");--> statement-breakpoint
CREATE INDEX "book_payers_invited_by_idx" ON "book_payers" USING btree ("invited_by");