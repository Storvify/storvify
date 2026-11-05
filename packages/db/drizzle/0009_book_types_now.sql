-- Håndskrevet: bogtyperne er nu "Ét kapitel af livet", "Livshistorie" og
-- "Brev til fremtiden" (docs/STORY_FLOW.md). Bøger med en udgået type flyttes
-- til "Ét kapitel af livet". Svar på de gamle emner bliver liggende, men hører
-- ikke længere til et emne i skabelonen.
UPDATE "books"
SET "template" = 'one-chapter',
    "title" = CASE WHEN "language" = 'en' THEN 'One chapter of life' ELSE 'Ét kapitel af livet' END,
    "updated_at" = now()
WHERE "template" IN ('childhood', 'love-story', 'working-life');--> statement-breakpoint
UPDATE "book_setup_steps"
SET "answers" = jsonb_build_object('templateId', 'one-chapter'),
    "updated_at" = now()
WHERE "step" = 'type'
  AND "answers"->>'templateId' IN ('childhood', 'love-story', 'working-life');--> statement-breakpoint
-- Kærlighedshistorie, mindebog og godnathistorie kommer senere. Deres
-- spørgsmål ligger stadig i Notion ("Spørgsmål og interview" → "Senere") og
-- lægges ind igen, når typerne bygges. Det gælder også åbnerne, der handler om
-- en anden end fortælleren. Interviews peger på emner, ikke på spørgsmål, så
-- intet mister sin reference. Oversættelserne følger med via cascade.
DELETE FROM "questions"
WHERE "category" IN ('love', 'memorial', 'bedtime')
   OR ("category" = 'opener' AND "narrator" <> 'self');
