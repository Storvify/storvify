ALTER TABLE "books" ADD COLUMN "extra_pages" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "gift_cards" ADD COLUMN "extra_pages" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "books" ADD CONSTRAINT "books_extra_pages_check" CHECK ("books"."extra_pages" >= 0);--> statement-breakpoint
ALTER TABLE "gift_cards" ADD CONSTRAINT "gift_cards_extra_pages_check" CHECK ("gift_cards"."extra_pages" >= 0);