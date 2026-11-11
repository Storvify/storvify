CREATE TABLE "gift_cards" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"purchaser_id" uuid,
	"stripe_session_id" text NOT NULL,
	"amount" integer,
	"currency" text,
	"paid_at" timestamp with time zone,
	"recipient_name" text NOT NULL,
	"recipient_email" text NOT NULL,
	"from_name" text NOT NULL,
	"message" text,
	"locale" text NOT NULL,
	"deliver_on" date NOT NULL,
	"sent_at" timestamp with time zone,
	"redeemed_by" uuid,
	"redeemed_at" timestamp with time zone,
	"book_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "gift_cards_code_unique" UNIQUE("code"),
	CONSTRAINT "gift_cards_stripeSessionId_unique" UNIQUE("stripe_session_id"),
	CONSTRAINT "gift_cards_bookId_unique" UNIQUE("book_id"),
	CONSTRAINT "gift_cards_code_check" CHECK ("gift_cards"."code" ~ '^[A-Z0-9]{6,12}$'),
	CONSTRAINT "gift_cards_locale_check" CHECK (locale in ('da', 'en'))
);
--> statement-breakpoint
ALTER TABLE "gift_cards" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "gift_cards" ADD CONSTRAINT "gift_cards_purchaser_id_profiles_id_fk" FOREIGN KEY ("purchaser_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gift_cards" ADD CONSTRAINT "gift_cards_redeemed_by_profiles_id_fk" FOREIGN KEY ("redeemed_by") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gift_cards" ADD CONSTRAINT "gift_cards_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "gift_cards_purchaser_idx" ON "gift_cards" USING btree ("purchaser_id");--> statement-breakpoint
CREATE INDEX "gift_cards_redeemed_by_idx" ON "gift_cards" USING btree ("redeemed_by");--> statement-breakpoint
CREATE INDEX "gift_cards_unsent_idx" ON "gift_cards" USING btree ("deliver_on") WHERE "gift_cards"."sent_at" is null and "gift_cards"."paid_at" is not null;