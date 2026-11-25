ALTER TABLE "question_translations" ADD COLUMN "prompts" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "question_translations" ADD COLUMN "source_prompts" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN "prompts" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "topic_follow_ups" ADD COLUMN "prompts" text[] DEFAULT '{}' NOT NULL;