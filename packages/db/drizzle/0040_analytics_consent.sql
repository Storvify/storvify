ALTER TABLE "profiles" ADD COLUMN "analytics_consent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "analytics_consent_version" text;