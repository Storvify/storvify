ALTER TABLE "profiles" ALTER COLUMN "theme" SET DEFAULT 'light';--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "onboarded_at" timestamp with time zone;--> statement-breakpoint
-- Alle, der allerede har en konto, har set appen uden onboarding. Kun nye brugere skal se den.
UPDATE "profiles" SET "onboarded_at" = now();