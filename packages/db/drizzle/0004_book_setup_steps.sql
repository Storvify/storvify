CREATE TABLE "book_setup_steps" (
	"book_id" uuid NOT NULL,
	"step" text NOT NULL,
	"answers" jsonb NOT NULL,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "book_setup_steps_book_id_step_pk" PRIMARY KEY("book_id","step"),
	CONSTRAINT "book_setup_steps_step_check" CHECK (step in ('type', 'voice'))
);
--> statement-breakpoint
ALTER TABLE "book_setup_steps" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "book_setup_steps" ADD CONSTRAINT "book_setup_steps_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "book_setup_steps_select_with_access" ON "book_setup_steps" AS PERMISSIVE FOR SELECT TO "authenticated" USING (exists (select 1 from book_access ba where ba.book_id = "book_setup_steps"."book_id" and ba.user_id = (select auth.uid())));--> statement-breakpoint
-- Håndskrevet: eksisterende bøger får deres klarede trin. Bogtypen er klaret
-- for alle bøger, der findes. Stemme-trinnet havde intet valg, da bøgerne blev
-- lavet, så færdige bøger får "kun tekst".
INSERT INTO "book_setup_steps" ("book_id", "step", "answers", "completed_at")
SELECT "id", 'type', jsonb_build_object('templateId', "template"), "created_at" FROM "books";--> statement-breakpoint
INSERT INTO "book_setup_steps" ("book_id", "step", "answers", "completed_at")
SELECT "id", 'voice', '{"readAloud": false}'::jsonb, "updated_at" FROM "books" WHERE "setup_step" IS NULL;
