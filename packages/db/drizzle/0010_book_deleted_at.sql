-- Soft delete af bøger. Kun kolonnen tilføjes. Drizzle ville også stramme
-- books_setup_step_check til ('type'), men gamle rækker har stadig 'voice', og
-- kolonnen fjernes alligevel i en senere migration (docs/STORY_FLOW.md).
ALTER TABLE "books" ADD COLUMN "deleted_at" timestamp with time zone;
