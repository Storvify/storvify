CREATE TABLE "follow_up_translations" (
	"follow_up_id" uuid NOT NULL,
	"locale" text NOT NULL,
	"text" text NOT NULL,
	"status" text NOT NULL,
	"source_text" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "follow_up_translations_follow_up_id_locale_pk" PRIMARY KEY("follow_up_id","locale"),
	CONSTRAINT "follow_up_translations_locale_check" CHECK (locale in ('da', 'en')),
	CONSTRAINT "follow_up_translations_status_check" CHECK (status in ('machine', 'reviewed'))
);
--> statement-breakpoint
ALTER TABLE "follow_up_translations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "question_translations" (
	"question_id" uuid NOT NULL,
	"locale" text NOT NULL,
	"text" text NOT NULL,
	"status" text NOT NULL,
	"source_text" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "question_translations_question_id_locale_pk" PRIMARY KEY("question_id","locale"),
	CONSTRAINT "question_translations_locale_check" CHECK (locale in ('da', 'en')),
	CONSTRAINT "question_translations_status_check" CHECK (status in ('machine', 'reviewed'))
);
--> statement-breakpoint
ALTER TABLE "question_translations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "follow_up_translations" ADD CONSTRAINT "follow_up_translations_follow_up_id_follow_ups_id_fk" FOREIGN KEY ("follow_up_id") REFERENCES "public"."follow_ups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_translations" ADD CONSTRAINT "question_translations_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE cascade ON UPDATE no action;