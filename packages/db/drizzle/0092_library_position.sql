ALTER TABLE "brand_assets" ADD COLUMN "position" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "stock_photos" ADD COLUMN "position" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
-- Eksisterende rækker beholder den rækkefølge, biblioteket viser i dag (nyeste først).
UPDATE "stock_photos" SET "position" = o."n" FROM (SELECT "id", row_number() OVER (ORDER BY "created_at" DESC) AS "n" FROM "stock_photos") o WHERE "stock_photos"."id" = o."id";--> statement-breakpoint
UPDATE "brand_assets" SET "position" = o."n" FROM (SELECT "id", row_number() OVER (PARTITION BY "kind" ORDER BY "created_at" DESC) AS "n" FROM "brand_assets") o WHERE "brand_assets"."id" = o."id";
