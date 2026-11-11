CREATE TABLE "book_prompt_choices" (
	"book_id" uuid NOT NULL,
	"topic_key" text NOT NULL,
	"slot" integer NOT NULL,
	"option_key" text NOT NULL,
	"life_stage" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "book_prompt_choices_book_id_topic_key_slot_pk" PRIMARY KEY("book_id","topic_key","slot"),
	CONSTRAINT "book_prompt_choices_life_stage_check" CHECK (life_stage in ('young', 'middle', 'senior'))
);
--> statement-breakpoint
ALTER TABLE "book_prompt_choices" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "book_prompt_choices" ADD CONSTRAINT "book_prompt_choices_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE cascade ON UPDATE no action;