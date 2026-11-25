ALTER TABLE "books" ADD COLUMN "cover_color" text DEFAULT 'bordeaux' NOT NULL;--> statement-breakpoint
ALTER TABLE "books" ADD CONSTRAINT "books_cover_color_check" CHECK (cover_color in ('bordeaux', 'coral', 'cream'));--> statement-breakpoint
-- Bøgerne beholder den farve, biblioteket gav dem: skiftevis efter, hvornår
-- skaberen oprettede dem (nextCoverColor i packages/shared). Biblioteket
-- talte kun bøger, der ikke er slettet; slettede bøger bliver bordeaux.
UPDATE "books" SET "cover_color" = (ARRAY['bordeaux', 'coral', 'cream'])[(n.rn % 3) + 1]
FROM (SELECT "id", row_number() OVER (PARTITION BY "creator_id" ORDER BY "created_at") - 1 AS rn FROM "books" WHERE "deleted_at" IS NULL) AS n
WHERE "books"."id" = n."id";
