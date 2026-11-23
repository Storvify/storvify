ALTER TABLE "story_facts" ADD COLUMN "alternatives" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "story_facts" ADD COLUMN "question" text;--> statement-breakpoint
ALTER TABLE "story_facts" ADD COLUMN "suggested" smallint;