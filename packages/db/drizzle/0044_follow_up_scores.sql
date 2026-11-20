ALTER TABLE "topic_follow_ups" DROP CONSTRAINT "topic_follow_ups_status_check";--> statement-breakpoint
ALTER TABLE "topic_follow_ups" ADD COLUMN "told" real;--> statement-breakpoint
ALTER TABLE "topic_follow_ups" ADD COLUMN "assumes" real;--> statement-breakpoint
ALTER TABLE "topic_follow_ups" ADD COLUMN "hard" real;--> statement-breakpoint
ALTER TABLE "topic_follow_ups" ADD CONSTRAINT "topic_follow_ups_status_check" CHECK (status in ('open', 'answered', 'replaced', 'dismissed', 'filtered'));