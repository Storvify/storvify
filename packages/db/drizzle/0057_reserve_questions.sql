ALTER TABLE "questions" ADD COLUMN "topic_key" text;--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN "topic_question" smallint;--> statement-breakpoint
ALTER TABLE "interview_messages" ADD COLUMN "reserve_question_id" uuid;--> statement-breakpoint
ALTER TABLE "interview_messages" ADD CONSTRAINT "interview_messages_reserve_question_id_questions_id_fk" FOREIGN KEY ("reserve_question_id") REFERENCES "public"."questions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "questions_topic_key_idx" ON "questions" USING btree ("topic_key");--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_topic_check" CHECK (("questions"."topic_key" is null) = ("questions"."topic_question" is null) and "questions"."topic_question" between 0 and 2);