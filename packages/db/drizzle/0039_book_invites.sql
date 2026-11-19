CREATE TABLE "book_invites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"book_id" uuid NOT NULL,
	"invited_by" uuid NOT NULL,
	"email" text,
	"token" text NOT NULL,
	"accepted_by" uuid,
	"accepted_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "book_invites_token_unique" UNIQUE("token")
);
--> statement-breakpoint
ALTER TABLE "book_invites" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "book_invites" ADD CONSTRAINT "book_invites_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "book_invites" ADD CONSTRAINT "book_invites_invited_by_profiles_id_fk" FOREIGN KEY ("invited_by") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "book_invites" ADD CONSTRAINT "book_invites_accepted_by_profiles_id_fk" FOREIGN KEY ("accepted_by") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "book_invites_book_id_idx" ON "book_invites" USING btree ("book_id");