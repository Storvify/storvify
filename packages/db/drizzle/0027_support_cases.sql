CREATE TABLE "support_attachments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"thread_id" uuid NOT NULL,
	"message_id" uuid,
	"name" text NOT NULL,
	"mime_type" text NOT NULL,
	"size" integer NOT NULL,
	"storage_path" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "support_attachments_storagePath_unique" UNIQUE("storage_path"),
	CONSTRAINT "support_attachments_mime_type_check" CHECK (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'))
);
--> statement-breakpoint
ALTER TABLE "support_attachments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "support_threads" ADD COLUMN "closed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "support_threads" ADD COLUMN "customer_read_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "support_attachments" ADD CONSTRAINT "support_attachments_thread_id_support_threads_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."support_threads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_attachments" ADD CONSTRAINT "support_attachments_message_id_support_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."support_messages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "support_attachments_thread_id_idx" ON "support_attachments" USING btree ("thread_id");--> statement-breakpoint
CREATE INDEX "support_attachments_message_id_idx" ON "support_attachments" USING btree ("message_id");