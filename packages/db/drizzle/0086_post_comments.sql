CREATE TABLE "post_comments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"post_id" uuid NOT NULL,
	"platform" text NOT NULL,
	"meta_id" text NOT NULL,
	"author" text NOT NULL,
	"body" text NOT NULL,
	"commented_at" timestamp with time zone NOT NULL,
	"suggestion" text,
	"status" text DEFAULT 'open' NOT NULL,
	"reply" text,
	"reply_meta_id" text,
	"last_error" text,
	"handled_by" uuid,
	"handled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "post_comments_metaId_unique" UNIQUE("meta_id"),
	CONSTRAINT "post_comments_platform_check" CHECK (platform in ('instagram', 'facebook')),
	CONSTRAINT "post_comments_status_check" CHECK (status in ('open', 'sending', 'replied', 'dismissed', 'failed'))
);
--> statement-breakpoint
ALTER TABLE "post_comments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "post_comments" ADD CONSTRAINT "post_comments_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "post_comments" ADD CONSTRAINT "post_comments_handled_by_users_id_fk" FOREIGN KEY ("handled_by") REFERENCES "auth"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "post_comments_status_idx" ON "post_comments" USING btree ("status");--> statement-breakpoint
CREATE INDEX "post_comments_post_id_idx" ON "post_comments" USING btree ("post_id");