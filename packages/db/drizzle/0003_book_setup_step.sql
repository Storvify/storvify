ALTER TABLE "books" ADD COLUMN "setup_step" text;--> statement-breakpoint
ALTER TABLE "books" ADD CONSTRAINT "books_setup_step_check" CHECK (setup_step in ('type', 'voice'));