CREATE TABLE "cookie_consents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"consent_id" text NOT NULL,
	"choice" text NOT NULL,
	"text_version" text NOT NULL,
	"domain" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cookie_consents_choice_check" CHECK (choice in ('granted', 'withdrawn'))
);
--> statement-breakpoint
ALTER TABLE "cookie_consents" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "cookie_consents_consent_id_idx" ON "cookie_consents" USING btree ("consent_id");