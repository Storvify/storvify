CREATE TABLE "brand_assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"path" text NOT NULL,
	"description" text NOT NULL,
	"background" text NOT NULL,
	"placement" text,
	"status" text DEFAULT 'ready' NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "brand_assets_kind_check" CHECK (kind in ('logo', 'element')),
	CONSTRAINT "brand_assets_background_check" CHECK (background in ('light', 'dark', 'any')),
	CONSTRAINT "brand_assets_placement_check" CHECK ("brand_assets"."placement" is null or placement in ('accent', 'backdrop')),
	CONSTRAINT "brand_assets_status_check" CHECK (status in ('ready', 'archived')),
	CONSTRAINT "brand_assets_placement_kind_check" CHECK (("brand_assets"."kind" = 'logo') = ("brand_assets"."placement" is null))
);
--> statement-breakpoint
ALTER TABLE "brand_assets" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "brand_assets" ADD CONSTRAINT "brand_assets_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE set null ON UPDATE no action;