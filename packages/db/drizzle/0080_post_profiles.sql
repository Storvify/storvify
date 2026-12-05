ALTER TABLE "posts" ADD COLUMN "profile" text DEFAULT 'da' NOT NULL;--> statement-breakpoint
ALTER TABLE "posts" ADD COLUMN "group_id" uuid;--> statement-breakpoint
ALTER TABLE "social_campaigns" ADD COLUMN "profiles" text[] DEFAULT '{da,en}'::text[] NOT NULL;--> statement-breakpoint
CREATE INDEX "posts_group_id_idx" ON "posts" USING btree ("group_id");--> statement-breakpoint
ALTER TABLE "posts" ADD CONSTRAINT "posts_profile_check" CHECK (profile in ('da', 'en'));--> statement-breakpoint
ALTER TABLE "social_campaigns" ADD CONSTRAINT "social_campaigns_profiles_check" CHECK (cardinality(profiles) > 0 and profiles <@ array['da', 'en']::text[]);