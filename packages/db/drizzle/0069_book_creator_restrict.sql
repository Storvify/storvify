ALTER TABLE "books" DROP CONSTRAINT "books_creator_id_profiles_id_fk";
--> statement-breakpoint
ALTER TABLE "books" ADD CONSTRAINT "books_creator_id_profiles_id_fk" FOREIGN KEY ("creator_id") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;