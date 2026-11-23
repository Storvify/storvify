ALTER TABLE "gift_cards" DROP CONSTRAINT "gift_cards_issue_reason_check";--> statement-breakpoint
ALTER TABLE "admin_actions" DROP CONSTRAINT "admin_actions_reason_check";--> statement-breakpoint
ALTER TABLE "gift_cards" ADD CONSTRAINT "gift_cards_issue_reason_check" CHECK (issue_reason in ('compensation', 'contest', 'press', 'test'));--> statement-breakpoint
ALTER TABLE "admin_actions" ADD CONSTRAINT "admin_actions_reason_check" CHECK (reason in ('compensation', 'contest', 'press', 'test'));