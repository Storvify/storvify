ALTER TABLE "voices" ADD COLUMN "sample_issue" text;--> statement-breakpoint
ALTER TABLE "voices" ADD CONSTRAINT "voices_sample_issue_check" CHECK (sample_issue in ('quiet', 'noisy'));