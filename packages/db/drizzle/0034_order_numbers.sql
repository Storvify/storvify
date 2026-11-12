CREATE SEQUENCE "public"."order_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1001 CACHE 1;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "number" integer DEFAULT nextval('order_number_seq') NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "payment_method" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "receipt_url" text;--> statement-breakpoint
ALTER TABLE "gift_cards" ADD COLUMN "number" integer DEFAULT nextval('order_number_seq') NOT NULL;--> statement-breakpoint
ALTER TABLE "gift_cards" ADD COLUMN "payment_method" text;--> statement-breakpoint
ALTER TABLE "gift_cards" ADD COLUMN "receipt_url" text;--> statement-breakpoint
ALTER TABLE "gift_cards" ADD COLUMN "opened_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_number_unique" UNIQUE("number");--> statement-breakpoint
ALTER TABLE "gift_cards" ADD CONSTRAINT "gift_cards_number_unique" UNIQUE("number");