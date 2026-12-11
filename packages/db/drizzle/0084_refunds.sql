CREATE TABLE "refunds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid,
	"gift_card_id" uuid,
	"amount" integer NOT NULL,
	"currency" text NOT NULL,
	"reason" text NOT NULL,
	"note" text NOT NULL,
	"status" text NOT NULL,
	"requested_by" uuid,
	"decided_by" uuid,
	"decided_at" timestamp with time zone,
	"decision_note" text,
	"stripe_refund_id" text,
	"failure_reason" text,
	"succeeded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "refunds_stripeRefundId_unique" UNIQUE("stripe_refund_id"),
	CONSTRAINT "refunds_target_check" CHECK ((order_id is null) <> (gift_card_id is null)),
	CONSTRAINT "refunds_amount_check" CHECK (amount > 0),
	CONSTRAINT "refunds_status_check" CHECK (status in ('requested', 'rejected', 'pending', 'succeeded', 'failed')),
	CONSTRAINT "refunds_reason_check" CHECK (reason in ('customer_request', 'duplicate', 'dissatisfied', 'technical_error', 'other'))
);
--> statement-breakpoint
ALTER TABLE "refunds" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "admin_actions" DROP CONSTRAINT "admin_actions_action_check";--> statement-breakpoint
ALTER TABLE "admin_actions" DROP CONSTRAINT "admin_actions_target_type_check";--> statement-breakpoint
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_gift_card_id_gift_cards_id_fk" FOREIGN KEY ("gift_card_id") REFERENCES "public"."gift_cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_requested_by_users_id_fk" FOREIGN KEY ("requested_by") REFERENCES "auth"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_decided_by_users_id_fk" FOREIGN KEY ("decided_by") REFERENCES "auth"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "refunds_order_id_idx" ON "refunds" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "refunds_gift_card_id_idx" ON "refunds" USING btree ("gift_card_id");--> statement-breakpoint
CREATE INDEX "refunds_status_idx" ON "refunds" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "refunds_open_order_idx" ON "refunds" USING btree ("order_id") WHERE status in ('requested', 'pending');--> statement-breakpoint
CREATE UNIQUE INDEX "refunds_open_gift_card_idx" ON "refunds" USING btree ("gift_card_id") WHERE status in ('requested', 'pending');--> statement-breakpoint
ALTER TABLE "admin_actions" ADD CONSTRAINT "admin_actions_action_check" CHECK (action in ('gift_issued', 'gift_resent', 'gift_cancelled', 'refund_requested', 'refund_approved', 'refund_rejected', 'thread_replied', 'thread_closed', 'thread_reopened', 'thread_marked_unread', 'feedback_created', 'feedback_replied', 'feedback_archived', 'feedback_restored', 'question_created', 'question_updated', 'question_archived', 'question_restored', 'translation_edited', 'report_reasonable', 'report_not_reasonable', 'thresholds_changed'));--> statement-breakpoint
ALTER TABLE "admin_actions" ADD CONSTRAINT "admin_actions_target_type_check" CHECK (target_type in ('gift_card', 'refund', 'support_thread', 'feedback', 'question', 'follow_up_report', 'follow_up_thresholds'));