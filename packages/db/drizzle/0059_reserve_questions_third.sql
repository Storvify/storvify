-- Det tredje sekundære spørgsmål (reserve i koden) til de 32 hovedspørgsmål,
-- der kun fik to i 0058 (docs/BOOK_PIPELINE.md, "Primære og sekundære
-- spørgsmål"). Hvert dækker en side af emnet, som det primære spørgsmål og de
-- to andre sekundære ikke dækker. To findes
-- allerede i banken fra Notion og kobles; resten lægges ind som nye.
UPDATE "questions" AS q
SET "topic_key" = v.topic_key, "topic_question" = v.topic_question
FROM (VALUES
  ('childhood', 'Var der en voksen uden for familien, der betød noget for dig?', 'people', 1),
  ('work', 'Hvad kunne man høre og lugte på arbejdspladsen?', 'work', 2)
) AS v(category, text, topic_key, topic_question)
WHERE q."source" = 'notion-v1' AND q."category" = v.category AND q."text" = v.text
  AND q."topic_key" IS NULL AND q."archived_at" IS NULL;
--> statement-breakpoint
-- De nye får en engelsk oversættelse med det samme, gemt som maskinudkast,
-- så de kan læses igennem i admin.
WITH v(text, en, category, type, topic_key, topic_question) AS (VALUES
  ('Hvilken historie fra dit liv fortæller du tit ved en middag?', 'Which story from your life do you often tell over dinner?', 'opener', 'core', 'core', 0),
  ('Hvilket kælenavn har du haft, og hvordan fik du det?', 'What nickname have you had, and how did you get it?', 'opener', 'episode', 'core', 1),
  ('Hvilken pinlig situation kan du grine af i dag?', 'Which embarrassing moment can you laugh about today?', 'opener', 'episode', 'core', 2),

  ('Hvordan så din skole ud, og hvor lå den?', 'What did your school look like, and where was it?', 'childhood', 'scene', 'school', 0),
  ('Er der en gang, du fik ballade i skolen?', 'Is there a time you got into trouble at school?', 'childhood', 'episode', 'school', 2),

  ('Hvor var du helst om sommeren, da du var teenager?', 'Where did you most like to be in the summer as a teenager?', 'youth', 'scene', 'teens', 2),

  ('Hvad brugte du dine penge på, det første år du boede for dig selv?', 'What did you spend your money on in your first year living on your own?', 'youth', 'everyday', 'leaving-home', 1),
  ('Hvor mødte du nye mennesker, da du lige var flyttet hjemmefra?', 'Where did you meet new people when you had just left home?', 'youth', 'scene', 'leaving-home', 2),

  ('Hvor var I, første gang I talte sammen?', 'Where were you the first time you talked to each other?', 'love', 'scene', 'love', 0),
  ('Hvilken sang forbinder du med den, du har elsket højest?', 'Which song do you link with the person you have loved most?', 'love', 'senses', 'love', 1),
  ('Hvordan fejrede I det, når der var noget at fejre?', 'How did you celebrate when there was something to celebrate?', 'love', 'everyday', 'love', 2),

  ('Hvordan var din første dag på et nyt arbejde?', 'What was your first day at a new job like?', 'work', 'episode', 'work', 0),
  ('Hvem var den sjoveste, du har arbejdet sammen med?', 'Who was the funniest person you have worked with?', 'work', 'person', 'work', 1),

  ('Hvordan gjorde I klar, før jeres første barn kom?', 'How did you get ready before your first child arrived?', 'family', 'episode', 'parenthood', 0),
  ('Hvordan var det ved middagsbordet, da børnene var små?', 'What was it like around the dinner table when the children were small?', 'family', 'everyday', 'parenthood', 1),
  ('Hvordan fejrede I børnenes fødselsdage?', 'How did you celebrate the children''s birthdays?', 'family', 'episode', 'parenthood', 2),

  ('Hvem har du altid kunnet regne med?', 'Who have you always been able to count on?', 'family', 'person', 'people', 0),
  ('Hvad laver du og dine nærmeste venner, når I ses?', 'What do you and your closest friends do when you get together?', 'family', 'everyday', 'people', 2),

  ('Hvilken dag har du glædet dig allermest til?', 'Which day have you looked forward to the most?', 'opener', 'episode', 'the-day', 0),
  ('Hvilken fest har du været inviteret til, som du stadig taler om?', 'Which party were you invited to that you still talk about?', 'opener', 'episode', 'the-day', 1),
  ('Er der et måltid, du husker, selvom det var en helt almindelig dag?', 'Is there a meal you remember, even though it was an ordinary day?', 'opener', 'senses', 'the-day', 2),

  ('Hvornår startede du på noget helt nyt?', 'When did you start something completely new?', 'opener', 'turning_point', 'turning-point', 0),
  ('Hvad savnede du mest fra det sted, du flyttede fra?', 'What did you miss most from the place you moved away from?', 'opener', 'scene', 'turning-point', 1),
  ('Hvornår har en uventet besked eller et brev ændret noget for dig?', 'When did an unexpected message or letter change something for you?', 'opener', 'turning_point', 'turning-point', 2),

  ('Hvilken ros har du fået, som du stadig husker?', 'What praise have you received that you still remember?', 'closing', 'episode', 'proud', 0),
  ('Hvad har du lavet til en anden, som blev taget godt imod?', 'What have you made for someone else that was well received?', 'closing', 'episode', 'proud', 1),
  ('Hvem har du set vokse op eller blive dygtig til noget?', 'Who have you watched grow up or become good at something?', 'closing', 'person', 'proud', 2),

  ('Hvad har du ændret mening om, efterhånden som du er blevet ældre?', 'What have you changed your mind about as you have grown older?', 'closing', 'meaning', 'today', 0),
  ('Hvad gør du altid om morgenen i dag?', 'What do you always do in the morning these days?', 'closing', 'everyday', 'today', 1),
  ('Hvilket sted vil du gerne besøge?', 'Which place would you like to visit?', 'closing', 'scene', 'today', 2)
),
inserted AS (
  INSERT INTO "questions" ("text", "category", "type", "narrator", "source", "topic_key", "topic_question")
  SELECT text, category, type, 'self', 'reserve-v2', topic_key, topic_question FROM v
  RETURNING "id", "text"
)
INSERT INTO "question_translations" ("question_id", "locale", "text", "status", "source_text")
SELECT inserted.id, 'en', v.en, 'machine', v.text
FROM inserted JOIN v ON v.text = inserted.text;
