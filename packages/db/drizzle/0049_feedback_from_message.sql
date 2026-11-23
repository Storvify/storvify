ALTER TABLE "feedback" ALTER COLUMN "user_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "feedback" ADD COLUMN "source_message_id" uuid;--> statement-breakpoint
ALTER TABLE "feedback" ADD COLUMN "created_by" uuid;--> statement-breakpoint
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_source_message_id_support_messages_id_fk" FOREIGN KEY ("source_message_id") REFERENCES "public"."support_messages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_sourceMessageId_unique" UNIQUE("source_message_id");--> statement-breakpoint
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_owner_check" CHECK ("feedback"."user_id" is not null or "feedback"."source_message_id" is not null);