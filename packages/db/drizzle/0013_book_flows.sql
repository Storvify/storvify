ALTER TABLE "interview_messages" ALTER COLUMN "topic_key" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "books" ADD COLUMN "template_version" integer DEFAULT 1 NOT NULL;