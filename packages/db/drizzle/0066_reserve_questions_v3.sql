-- Sekundære spørgsmål (reserve i koden), der lå for tæt på det primære
-- spørgsmål, afløses af nye (docs/BOOK_PIPELINE.md, "Primære og sekundære
-- spørgsmål"). Et sekundært spørgsmål skal være et andet spørgsmål om samme
-- emne, ikke det primære med andre ord, så fortælleren kan vælge noget, der
-- er lettere at svare på. Gennemgået 26. nov. 2026: 28 af de 126 var en
-- dublet af det primære, en omformulering af det eller tre ens spørgsmål.
--
-- De gamle findes på emne og tekst, så et spørgsmål, der er rettet i admin,
-- bliver stående. Spørgsmål fra Notion hører til banken og kobles kun fra;
-- dem, der blev lavet som sekundære (reserve-v1, reserve-v2), arkiveres. Svar,
-- der allerede er givet til dem, peger stadig på dem.
WITH old(topic_key, text) AS (VALUES
  ('core', 'Hvilken historie fortæller du tit, når du møder nye mennesker?'),
  ('core', 'Hvilken historie fra dit liv bliver bedre, hver gang du fortæller den?'),
  ('core', 'Hvilken historie fra dit liv fortæller du tit ved en middag?'),
  ('core', 'Hvad gjorde du som barn, som familien stadig taler om?'),
  ('core', 'Hvilken historie om dig fortæller dine venner, når du ikke er der?'),
  ('core', 'Hvilken pinlig situation kan du grine af i dag?'),
  ('childhood', 'Hvad var den største dag i din barndom?'),
  ('teens', 'Hvad lavede du og dine venner en helt almindelig lørdag aften?'),
  ('teens', 'Hvor mødtes du og dine venner, når I skulle ses?'),
  ('teens', 'Hvor var du helst om sommeren, da du var teenager?'),
  ('leaving-home', 'Hvornår flyttede du hjemmefra, og hvordan var den første nat?'),
  ('leaving-home', 'Hvor mødte du nye mennesker, da du lige var flyttet hjemmefra?'),
  ('love', 'Fortæl om første gang, du var forelsket.'),
  ('love', 'Hvor var I, første gang I talte sammen?'),
  ('love', 'Er der en dag sammen, du husker særligt godt?'),
  ('parenthood', 'Fortæl om den dag, dit første barn blev født.'),
  ('parenthood', 'Fortæl om en sommerferie, som familien stadig taler om.'),
  ('people', 'Hvem har du altid kunnet regne med?'),
  ('people', 'Var der en voksen uden for familien, der betød noget for dig?'),
  ('people', 'Hvilken ven har du haft mange sjove oplevelser med?'),
  ('the-day', 'Hvilken dag ville du gerne opleve igen?'),
  ('the-day', 'Hvilken fest har du selv holdt, som du husker?'),
  ('the-day', 'Hvilken fest har du været inviteret til, som du stadig taler om?'),
  ('the-day', 'Hvilken morgen husker du, uden at vide helt hvorfor?'),
  ('turning-point', 'Var der en beslutning dengang, der ændrede alt?'),
  ('turning-point', 'Hvornår var du det rigtige sted på det rigtige tidspunkt?'),
  ('proud', 'Hvornår har du klaret noget, du ikke troede, du kunne?'),
  ('proud', 'Hvornår har en anden gjort dig rigtig stolt?')
)
UPDATE "questions" AS q
SET
  "topic_key" = CASE WHEN q."source" = 'notion-v1' THEN NULL ELSE q."topic_key" END,
  "topic_question" = CASE WHEN q."source" = 'notion-v1' THEN NULL ELSE q."topic_question" END,
  "archived_at" = CASE WHEN q."source" = 'notion-v1' THEN q."archived_at" ELSE now() END
FROM old
WHERE q."topic_key" = old.topic_key AND q."text" = old.text AND q."archived_at" IS NULL;
--> statement-breakpoint
-- De nye dækker hver en side af emnet, som det primære og de to andre
-- sekundære ikke dækker, og spørger til noget konkret: en ting, en person, et
-- sted eller en bestemt slags begivenhed. Engelsk og ledetråde lægges ind med
-- det samme som maskinudkast, så de kan læses igennem i admin.
WITH v(text, en, category, type, topic_key, topic_question, da_prompts, en_prompts) AS (VALUES
  ('Hvilken historie om en anden i familien fortæller du tit?', 'Which story about someone else in your family do you often tell?', 'opener', 'person', 'core', 0,
   ARRAY['Hvem handler den om?', 'Hvor foregår den?', 'Hvem hørte du den fra?'],
   ARRAY['Who is it about?', 'Where does it take place?', 'Who did you hear it from?']),
  ('Er der en tur eller rejse, du altid ender med at fortælle om?', 'Is there a trip or journey you always end up telling about?', 'opener', 'episode', 'core', 0,
   ARRAY['Hvor gik turen hen?', 'Hvem var med?', 'Hvad gik ikke som planlagt?'],
   ARRAY['Where did the trip go?', 'Who was with you?', 'What did not go to plan?']),
  ('Hvad er det vildeste, du har været med til?', 'What is the wildest thing you have been part of?', 'opener', 'episode', 'core', 0,
   ARRAY['Hvor var du?', 'Hvem fik dig med?', 'Hvad sagde folk bagefter?'],
   ARRAY['Where were you?', 'Who got you to join?', 'What did people say afterwards?']),
  ('Hvad er du kendt for at sige eller gøre i familien?', 'What are you known for saying or doing in the family?', 'opener', 'everyday', 'core', 1,
   ARRAY['Hvem siger det tit om dig?', 'Hvornår begyndte det?', 'Gør du det stadig?'],
   ARRAY['Who often says it about you?', 'When did it start?', 'Do you still do it?']),
  ('Hvilken ting har du ødelagt eller tabt, som der stadig bliver talt om?', 'What have you broken or lost that people still talk about?', 'opener', 'episode', 'core', 1,
   ARRAY['Hvad var det?', 'Hvem ejede det?', 'Hvad skete der bagefter?'],
   ARRAY['What was it?', 'Who did it belong to?', 'What happened afterwards?']),
  ('Hvilken drillestreg eller spøg har du lavet med nogen?', 'What prank or joke have you played on someone?', 'opener', 'episode', 'core', 2,
   ARRAY['Hvem gik det ud over?', 'Hvem var med på den?', 'Hvordan fandt de ud af det?'],
   ARRAY['Who was on the receiving end?', 'Who was in on it?', 'How did they find out?']),

  ('Hvilken gave fra din barndom husker du bedst?', 'Which present from your childhood do you remember best?', 'childhood', 'episode', 'childhood', 2,
   ARRAY['Hvem gav dig den?', 'Hvad var anledningen?', 'Hvad blev der af den?'],
   ARRAY['Who gave it to you?', 'What was the occasion?', 'What became of it?']),

  ('Hvad havde du på, når du skulle ud med vennerne?', 'What did you wear when you went out with your friends?', 'youth', 'everyday', 'teens', 1,
   ARRAY['Hvor købte du tøjet?', 'Hvad sagde dine forældre til det?', 'Hvem klædte sig ligesom dig?'],
   ARRAY['Where did you buy the clothes?', 'What did your parents say about it?', 'Who dressed like you?']),
  ('Hvordan holdt du kontakt med dine venner, da du var teenager?', 'How did you keep in touch with your friends as a teenager?', 'youth', 'everyday', 'teens', 1,
   ARRAY['Havde I telefon derhjemme?', 'Skrev I sedler eller breve?', 'Hvor ventede du på dem?'],
   ARRAY['Did you have a phone at home?', 'Did you write notes or letters?', 'Where did you wait for them?']),
  ('Hvilken koncert eller fest husker du fra dine teenageår?', 'Which concert or party do you remember from your teenage years?', 'youth', 'episode', 'teens', 2,
   ARRAY['Hvor var det?', 'Hvem tog du med?', 'Hvordan kom du hjem?'],
   ARRAY['Where was it?', 'Who did you go with?', 'How did you get home?']),

  ('Hvad sagde dine forældre, da du flyttede hjemmefra?', 'What did your parents say when you left home?', 'youth', 'person', 'leaving-home', 0,
   ARRAY['Hjalp de dig med flytningen?', 'Hvad gav de dig med?', 'Hvor tit så I hinanden bagefter?'],
   ARRAY['Did they help you move?', 'What did they give you to take along?', 'How often did you see each other afterwards?']),
  ('Hvordan holdt du kontakt med familien, da du lige var flyttet hjemmefra?', 'How did you keep in touch with your family when you had just left home?', 'youth', 'everyday', 'leaving-home', 2,
   ARRAY['Ringede eller skrev I?', 'Hvor tit tog du hjem?', 'Hvem fra familien så du mest til?'],
   ARRAY['Did you call or write?', 'How often did you go home?', 'Who in the family did you see the most?']),

  ('Hvem fortalte du først om den, du var forelsket i?', 'Who did you first tell about the person you were in love with?', 'love', 'person', 'love', 0,
   ARRAY['Hvor var I, da du fortalte det?', 'Hvad sagde personen?', 'Hvornår mødte de hinanden?'],
   ARRAY['Where were you when you told them?', 'What did they say?', 'When did they meet?']),
  ('Hvilket brev, kort eller besked fra en, du har elsket, har du gemt?', 'Which letter, card or message from someone you have loved have you kept?', 'love', 'episode', 'love', 0,
   ARRAY['Hvad stod der?', 'Hvornår fik du det?', 'Hvor gemmer du det?'],
   ARRAY['What did it say?', 'When did you get it?', 'Where do you keep it?']),
  ('Hvilken gave fra en, du har elsket, husker du?', 'Which present from someone you have loved do you remember?', 'love', 'episode', 'love', 2,
   ARRAY['Hvad var anledningen?', 'Hvor var I, da du fik den?', 'Har du den stadig?'],
   ARRAY['What was the occasion?', 'Where were you when you got it?', 'Do you still have it?']),

  ('Hvilke ting fra jeres første barns første år har du gemt?', 'What have you kept from your first child''s first year?', 'family', 'everyday', 'parenthood', 0,
   ARRAY['Hvor ligger de?', 'Hvem gav jer dem?', 'Hvilken af dem tager du oftest frem?'],
   ARRAY['Where are they kept?', 'Who gave them to you?', 'Which one do you take out most often?']),
  ('Hvilken jul eller højtid med børnene husker du særligt godt?', 'Which Christmas or holiday with the children do you remember especially well?', 'family', 'episode', 'parenthood', 2,
   ARRAY['Hvor holdt I den?', 'Hvem var med?', 'Hvad fik børnene?'],
   ARRAY['Where did you spend it?', 'Who was there?', 'What did the children get?']),

  ('Hvis billede står fremme hjemme hos dig?', 'Whose photo is on display in your home?', 'family', 'person', 'people', 0,
   ARRAY['Hvor står det?', 'Hvornår er det taget?', 'Hvem tog billedet?'],
   ARRAY['Where is it?', 'When was it taken?', 'Who took the photo?']),
  ('Hvem fortalte dig historier, da du var barn?', 'Who told you stories when you were a child?', 'childhood', 'person', 'people', 1,
   ARRAY['Hvor sad I?', 'Hvilken historie hørte du helst?', 'Hvordan fortalte personen?'],
   ARRAY['Where did you sit?', 'Which story did you like best?', 'How did they tell it?']),
  ('Hvem har du mistet kontakten med, men tænker stadig på?', 'Who have you lost touch with but still think about?', 'family', 'person', 'people', 2,
   ARRAY['Hvordan kendte I hinanden?', 'Hvad lavede I sammen?', 'Hvornår så I hinanden sidst?'],
   ARRAY['How did you know each other?', 'What did you do together?', 'When did you last see each other?']),

  ('Hvornår har du været med til noget, der kom i avisen?', 'When were you part of something that made the newspaper?', 'opener', 'episode', 'the-day', 0,
   ARRAY['Hvad skete der?', 'Hvem var med?', 'Har du gemt udklippet?'],
   ARRAY['What happened?', 'Who was there?', 'Did you keep the cutting?']),
  ('Hvem holdt den bedste tale, du har hørt?', 'Who gave the best speech you have heard?', 'opener', 'person', 'the-day', 1,
   ARRAY['Hvad var anledningen?', 'Hvad sagde personen?', 'Hvordan tog folk imod den?'],
   ARRAY['What was the occasion?', 'What did they say?', 'How did people react?']),
  ('Hvilken sang får dig til at tænke på en bestemt fest?', 'Which song makes you think of a particular party?', 'opener', 'senses', 'the-day', 1,
   ARRAY['Hvem spillede den?', 'Hvor var festen?', 'Hvem dansede du med?'],
   ARRAY['Who played it?', 'Where was the party?', 'Who did you dance with?']),
  ('Hvilken duft minder dig om en bestemt dag?', 'Which smell reminds you of a particular day?', 'opener', 'senses', 'the-day', 2,
   ARRAY['Hvor var du den dag?', 'Hvem var der?', 'Hvornår lugtede du den sidst?'],
   ARRAY['Where were you that day?', 'Who was there?', 'When did you last smell it?']),

  ('Hvem gav dig et godt råd, da du stod foran et stort valg?', 'Who gave you good advice when you faced a big choice?', 'opener', 'person', 'turning-point', 0,
   ARRAY['Hvad sagde personen?', 'Fulgte du rådet?', 'Hvordan kendte I hinanden?'],
   ARRAY['What did they say?', 'Did you follow the advice?', 'How did you know each other?']),
  ('Hvem gav dig en chance, du ikke havde regnet med?', 'Who gave you a chance you had not expected?', 'opener', 'person', 'turning-point', 2,
   ARRAY['Hvad fik du chancen til?', 'Hvordan kendte I hinanden?', 'Hvad kom der ud af det?'],
   ARRAY['What was the chance?', 'How did you know each other?', 'What came of it?']),

  ('Hvilket diplom, bevis eller pokal har du gemt?', 'Which diploma, certificate or trophy have you kept?', 'closing', 'episode', 'proud', 0,
   ARRAY['Hvad fik du det for?', 'Hvem var med, da du fik det?', 'Hvor hænger eller står det?'],
   ARRAY['What did you get it for?', 'Who was there when you got it?', 'Where does it hang or stand?']),
  ('Hvem har du siddet og klappet for til en afslutning eller en forestilling?', 'Who have you sat and applauded at a graduation or a performance?', 'closing', 'person', 'proud', 2,
   ARRAY['Hvad var det for en dag?', 'Hvor sad du?', 'Hvad sagde I til hinanden bagefter?'],
   ARRAY['What kind of day was it?', 'Where did you sit?', 'What did you say to each other afterwards?'])
),
inserted AS (
  INSERT INTO "questions" ("text", "category", "type", "narrator", "source", "topic_key", "topic_question", "prompts")
  SELECT text, category, type, 'self', 'reserve-v3', topic_key, topic_question, da_prompts FROM v
  RETURNING "id", "text"
)
INSERT INTO "question_translations" ("question_id", "locale", "text", "status", "source_text", "prompts", "source_prompts")
SELECT inserted.id, 'en', v.en, 'machine', v.text, v.en_prompts, v.da_prompts
FROM inserted JOIN v ON v.text = inserted.text;
