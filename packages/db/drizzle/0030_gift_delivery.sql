DROP INDEX "gift_cards_unsent_idx";--> statement-breakpoint
ALTER TABLE "gift_cards" ALTER COLUMN "recipient_email" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "gift_cards" ADD COLUMN "delivery" text DEFAULT 'email' NOT NULL;--> statement-breakpoint
ALTER TABLE "gift_cards" ADD COLUMN "copy_to_buyer" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX "gift_cards_unsent_idx" ON "gift_cards" USING btree ("deliver_on") WHERE "gift_cards"."sent_at" is null and "gift_cards"."paid_at" is not null and "gift_cards"."delivery" = 'email';--> statement-breakpoint
ALTER TABLE "gift_cards" ADD CONSTRAINT "gift_cards_delivery_check" CHECK (delivery in ('email', 'print'));