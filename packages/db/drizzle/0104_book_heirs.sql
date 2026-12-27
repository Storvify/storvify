CREATE TABLE "book_heirs" (
	"book_id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"consent_version" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "book_heirs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "book_heirs" ADD CONSTRAINT "book_heirs_book_access_fk" FOREIGN KEY ("book_id","user_id") REFERENCES "public"."book_access"("book_id","user_id") ON DELETE cascade ON UPDATE no action;