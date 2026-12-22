CREATE TABLE "store_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"store" text NOT NULL,
	"kind" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"order_id" uuid,
	"refund_id" uuid,
	"purchase_id" uuid,
	"token" text,
	"amount" integer NOT NULL,
	"currency" text NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"send_after" timestamp with time zone NOT NULL,
	"sent_at" timestamp with time zone,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "store_reports_refundId_unique" UNIQUE("refund_id"),
	CONSTRAINT "store_reports_store_check" CHECK (store in ('apple', 'google')),
	CONSTRAINT "store_reports_kind_check" CHECK (kind in ('purchase', 'refund', 'unused')),
	CONSTRAINT "store_reports_status_check" CHECK (status in ('pending', 'sent', 'manual'))
);
--> statement-breakpoint
ALTER TABLE "store_reports" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "stripe_payment_intent_id" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "store" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "store_token" text;--> statement-breakpoint
ALTER TABLE "store_reports" ADD CONSTRAINT "store_reports_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "store_reports" ADD CONSTRAINT "store_reports_refund_id_refunds_id_fk" FOREIGN KEY ("refund_id") REFERENCES "public"."refunds"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "store_reports_pending_idx" ON "store_reports" USING btree ("send_after") WHERE status = 'pending';--> statement-breakpoint
CREATE UNIQUE INDEX "store_reports_order_kind_idx" ON "store_reports" USING btree ("order_id","kind") WHERE kind <> 'refund';--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_stripePaymentIntentId_unique" UNIQUE("stripe_payment_intent_id");