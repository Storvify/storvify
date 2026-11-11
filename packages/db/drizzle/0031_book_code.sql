ALTER TABLE "books" ADD COLUMN "code" text;--> statement-breakpoint
ALTER TABLE "books" ADD CONSTRAINT "books_code_unique" UNIQUE("code");--> statement-breakpoint
-- Eksisterende bøger får en kode med samme alfabet som BOOK_CODE_ALPHABET.
UPDATE "books" SET "code" = (
  SELECT string_agg(substr('23456789abcdefghijkmnpqrstuvwxyz', 1 + floor(random() * 32)::int, 1), '')
  FROM generate_series(1, 8)
  WHERE "books"."id" IS NOT NULL
) WHERE "code" IS NULL;
