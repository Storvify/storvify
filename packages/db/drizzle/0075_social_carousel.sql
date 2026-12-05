ALTER TABLE "posts" DROP CONSTRAINT "posts_media_type_check";--> statement-breakpoint
ALTER TABLE "posts" ADD COLUMN "carousel_urls" text[];--> statement-breakpoint
ALTER TABLE "posts" ADD CONSTRAINT "posts_media_type_check" CHECK (media_type in ('image', 'video', 'carousel'));