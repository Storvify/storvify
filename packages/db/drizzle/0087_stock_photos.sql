CREATE TABLE "stock_photos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"path" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"has_people" boolean DEFAULT false NOT NULL,
	"source" text NOT NULL,
	"source_url" text,
	"status" text DEFAULT 'describing' NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stock_photos_source_check" CHECK (source in ('pexels', 'unsplash', 'own', 'other')),
	CONSTRAINT "stock_photos_status_check" CHECK (status in ('describing', 'ready', 'archived'))
);
--> statement-breakpoint
ALTER TABLE "stock_photos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "posts" ADD COLUMN "photo_id" uuid;--> statement-breakpoint
ALTER TABLE "posts" ADD COLUMN "unedited_media_url" text;--> statement-breakpoint
ALTER TABLE "stock_photos" ADD CONSTRAINT "stock_photos_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "posts" ADD CONSTRAINT "posts_photo_id_stock_photos_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."stock_photos"("id") ON DELETE set null ON UPDATE no action;