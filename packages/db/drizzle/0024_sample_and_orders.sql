-- Oprindeligt 0019_sample_and_orders på main. Flyttet til 0024 ved merge af
-- dashboard: dens tidsstempel var ældre end dashboards migrationer, der allerede
-- var kørt, så Drizzle ville springe den over.
CREATE TABLE "audio_tracks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"book_id" uuid NOT NULL,
	"voice" text NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"storage_path" text,
	"duration_ms" integer DEFAULT 0 NOT NULL,
	"words" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "audio_tracks_book_voice_unique" UNIQUE("book_id","voice"),
	CONSTRAINT "audio_tracks_voice_check" CHECK (voice in ('own', 'ida', 'mads')),
	CONSTRAINT "audio_tracks_status_check" CHECK (status in ('queued', 'ready', 'failed'))
);
--> statement-breakpoint
ALTER TABLE "audio_tracks" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"book_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"stripe_session_id" text NOT NULL,
	"amount" integer,
	"currency" text,
	"paid_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "orders_stripeSessionId_unique" UNIQUE("stripe_session_id")
);
--> statement-breakpoint
ALTER TABLE "orders" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "books" ADD COLUMN "paid_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "audio_tracks" ADD CONSTRAINT "audio_tracks_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Privat bucket til bøgernes lyd. Adgang kun via api med signerede URL'er.
insert into storage.buckets (id, name, public)
values ('book-audio', 'book-audio', false)
on conflict (id) do nothing;
