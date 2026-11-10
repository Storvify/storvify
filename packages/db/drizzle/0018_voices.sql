CREATE TABLE "voices" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"consent_at" timestamp with time zone NOT NULL,
	"consent_version" text NOT NULL,
	"sample_path" text,
	"sample_duration_ms" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "voices" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "books" ADD COLUMN "read_aloud" text;--> statement-breakpoint
ALTER TABLE "voices" ADD CONSTRAINT "voices_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "books" ADD CONSTRAINT "books_read_aloud_check" CHECK (read_aloud in ('voice', 'text'));--> statement-breakpoint
CREATE POLICY "voices_select_own" ON "voices" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("voices"."user_id" = (select auth.uid()));