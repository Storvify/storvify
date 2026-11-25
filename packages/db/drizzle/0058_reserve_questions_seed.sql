-- Reservespørgsmål til emnernes hovedspørgsmål (docs/BOOK_PIPELINE.md,
-- "Reservespørgsmål"). 2-3 pr. hovedspørgsmål. Først kobles de spørgsmål fra
-- Notion, der passer; derefter lægges nye ind, hvor banken manglede nogen.
-- Notion-spørgsmålene findes på teksten. Er en tekst rettet i admin, kobles
-- den ikke, og så kan den kobles i admin.
UPDATE "questions" AS q
SET "topic_key" = v.topic_key, "topic_question" = v.topic_question
FROM (VALUES
  ('childhood', 'Hvilket legetøj eller hvilken ting passede du allermest på?', 'childhood', 0),
  ('childhood', 'Hvem var din bedste ven, og hvad lavede I sammen?', 'childhood', 0),
  ('childhood', 'Havde du et kæledyr eller et dyr du passede?', 'childhood', 0),
  ('childhood', 'Hvad fik I at spise til hverdag, og hvad fik I kun til fest?', 'childhood', 1),
  ('childhood', 'Hvad er dit allerførste minde?', 'childhood', 2),
  ('childhood', 'Hvad var den største dag i din barndom?', 'childhood', 2),
  ('home', 'Gå mig gennem døren. Hvad er det første jeg ser?', 'home', 0),
  ('home', 'Hvad skete der i haven eller på gårdspladsen?', 'home', 0),
  ('childhood', 'Hvad kunne man lugte i køkkenet derhjemme?', 'home', 0),
  ('home', 'Hvordan var byen, da du var ung? Hvad er der ikke mere?', 'home', 1),
  ('youth', 'Hvilken musik hørte I, og hvor hørte I den?', 'teens', 0),
  ('youth', 'Hvad drømte du om at blive?', 'teens', 0),
  ('youth', 'Hvad var det første, du købte for dine egne penge?', 'teens', 0),
  ('youth', 'Hvad lavede du og dine venner en helt almindelig lørdag aften?', 'teens', 1),
  ('youth', 'Hvad var din første rigtige rejse?', 'teens', 2),
  ('youth', 'Hvornår flyttede du hjemmefra, og hvordan var den første nat?', 'leaving-home', 0),
  ('youth', 'Hvornår følte du dig voksen første gang?', 'leaving-home', 0),
  ('youth', 'Fortæl om første gang, du var forelsket.', 'love', 0),
  ('work', 'Tag mig gennem en arbejdsdag, fra du mødte til du gik hjem.', 'work', 0),
  ('work', 'Hvem lærte du mest af på arbejdet?', 'work', 1),
  ('work', 'Hvilket værktøj eller hvilken ting fra arbejdet husker du bedst?', 'work', 2),
  ('work', 'Hvad var du stolt af at kunne, som andre ikke kunne?', 'work', 2),
  ('family', 'Fortæl om den dag, dit første barn blev født.', 'parenthood', 0),
  ('family', 'Hvad gjorde I sammen som familie, som ingen andre gjorde?', 'parenthood', 1),
  ('family', 'Fortæl om en sommerferie, som familien stadig taler om.', 'parenthood', 2),
  ('family', 'Hvordan var dine bedsteforældre? Hvad lugtede der af hjemme hos dem?', 'people', 1),
  ('youth', 'Var der en beslutning dengang, der ændrede alt?', 'turning-point', 0)
) AS v(category, text, topic_key, topic_question)
WHERE q."source" = 'notion-v1' AND q."category" = v.category AND q."text" = v.text;
--> statement-breakpoint
-- De nye får en engelsk oversættelse med det samme, gemt som maskinudkast,
-- så de kan læses igennem i admin.
WITH v(text, en, category, type, topic_key, topic_question) AS (VALUES
  ('Hvilken historie fortæller du tit, når du møder nye mennesker?', 'Which story do you often tell when you meet new people?', 'opener', 'core', 'core', 0),
  ('Hvilken historie fra dit liv bliver bedre, hver gang du fortæller den?', 'Which story from your life gets better every time you tell it?', 'opener', 'core', 'core', 0),
  ('Hvad gjorde du som barn, som familien stadig taler om?', 'What did you do as a child that the family still talks about?', 'opener', 'episode', 'core', 1),
  ('Hvilken historie om dig fortæller dine venner, når du ikke er der?', 'Which story about you do your friends tell when you are not around?', 'opener', 'episode', 'core', 1),
  ('Hvornår er noget gået helt anderledes, end du havde planlagt?', 'When did something turn out completely differently than you had planned?', 'opener', 'episode', 'core', 2),
  ('Hvem har du grinet mest sammen med i dit liv?', 'Who have you laughed with the most in your life?', 'opener', 'person', 'core', 2),

  ('Hvad lavede du, når du kom hjem fra skole?', 'What did you do when you got home from school?', 'childhood', 'everyday', 'childhood', 1),
  ('Hvordan kom du rundt, da du var barn?', 'How did you get around as a child?', 'childhood', 'everyday', 'childhood', 1),
  ('Er der en ferie fra din barndom, du husker?', 'Is there a holiday from your childhood that you remember?', 'childhood', 'episode', 'childhood', 2),

  ('Hvor gik I hen for at handle, der hvor du voksede op?', 'Where did you go shopping where you grew up?', 'home', 'scene', 'home', 1),
  ('Hvor legede børnene i nabolaget?', 'Where did the children in the neighbourhood play?', 'home', 'scene', 'home', 1),
  ('Hvad lavede I derhjemme om søndagen?', 'What did you do at home on Sundays?', 'home', 'everyday', 'home', 2),
  ('Hvem kom på besøg i dit barndomshjem?', 'Who came to visit in your childhood home?', 'home', 'person', 'home', 2),
  ('Hvad gjorde I altid på samme måde hvert år derhjemme?', 'What did you always do the same way every year at home?', 'home', 'everyday', 'home', 2),

  ('Hvem sad du ved siden af i klassen?', 'Who did you sit next to in class?', 'childhood', 'person', 'school', 0),
  ('Hvilket fag var du bedst til?', 'Which subject were you best at?', 'childhood', 'everyday', 'school', 0),
  ('Hvordan kom du i skole om morgenen?', 'How did you get to school in the morning?', 'childhood', 'everyday', 'school', 1),
  ('Hvad lavede I i frikvartererne?', 'What did you do during breaks?', 'childhood', 'everyday', 'school', 1),
  ('Hvad havde du med i madpakken?', 'What did you have in your packed lunch?', 'childhood', 'senses', 'school', 1),
  ('Er der en skoleudflugt eller lejrskole, du husker?', 'Is there a school trip or camp you remember?', 'childhood', 'episode', 'school', 2),
  ('Hvordan var din sidste dag i skolen?', 'What was your last day of school like?', 'childhood', 'episode', 'school', 2),

  ('Hvor mødtes du og dine venner, når I skulle ses?', 'Where did you and your friends meet up?', 'youth', 'scene', 'teens', 1),
  ('Hvad lavede du i fritiden ud over skolen?', 'What did you do in your spare time besides school?', 'youth', 'everyday', 'teens', 1),
  ('Hvad var dit første fritidsjob?', 'What was your first part-time job?', 'youth', 'episode', 'teens', 2),

  ('Hvad tog du med dig, da du flyttede hjemmefra?', 'What did you take with you when you left home?', 'youth', 'object', 'leaving-home', 0),
  ('Hvad lavede du tit til aftensmad, da du boede for dig selv?', 'What did you often make for dinner when you lived on your own?', 'youth', 'everyday', 'leaving-home', 1),
  ('Hvad lavede du om aftenen, det første år du boede for dig selv?', 'What did you do in the evenings during your first year living on your own?', 'youth', 'everyday', 'leaving-home', 1),
  ('Hvem boede du sammen med eller ved siden af, det første sted du boede?', 'Who did you live with or next to in the first place you lived?', 'youth', 'person', 'leaving-home', 2),
  ('Hvem kom tit på besøg, da du lige var flyttet hjemmefra?', 'Who often came to visit when you had just left home?', 'youth', 'person', 'leaving-home', 2),

  ('Hvad lagde du først mærke til ved den, du har elsket højest?', 'What did you first notice about the person you have loved most?', 'love', 'person', 'love', 0),
  ('Hvad var jeres første rigtige aftale?', 'What was your first real date?', 'love', 'episode', 'love', 1),
  ('Hvad har I altid grinet af sammen?', 'What have you always laughed about together?', 'love', 'everyday', 'love', 1),
  ('Er der en dag sammen, du husker særligt godt?', 'Is there a day together you remember especially well?', 'love', 'episode', 'love', 2),
  ('Hvilket sted betyder noget særligt for jer to?', 'Which place means something special to the two of you?', 'love', 'scene', 'love', 2),

  ('Hvad drømte du om at arbejde med, da du var ung?', 'What did you dream of working with when you were young?', 'work', 'core', 'work', 0),
  ('Hvem spiste du frokost med på arbejdet?', 'Who did you have lunch with at work?', 'work', 'person', 'work', 1),

  ('Hvordan fandt I på navnet til jeres første barn?', 'How did you choose the name for your first child?', 'family', 'episode', 'parenthood', 0),
  ('Hvad sang eller læste du for dine børn, da de var små?', 'What did you sing or read to your children when they were small?', 'family', 'everyday', 'parenthood', 1),
  ('Hvad gjorde dine børn, da de var små, som du stadig griner af?', 'What did your children do when they were small that still makes you laugh?', 'family', 'episode', 'parenthood', 2),

  ('Hvem ringer du til, når der sker noget godt?', 'Who do you call when something good happens?', 'family', 'person', 'people', 0),
  ('Hvem har lært dig noget, du stadig bruger?', 'Who taught you something you still use?', 'family', 'person', 'people', 0),
  ('Hvem passede dig, når dine forældre ikke var hjemme?', 'Who looked after you when your parents were not at home?', 'family', 'person', 'people', 1),
  ('Hvilken ven har du haft mange sjove oplevelser med?', 'Which friend have you had a lot of fun experiences with?', 'family', 'person', 'people', 2),
  ('Hvem var din bedste nabo?', 'Who was your best neighbour?', 'family', 'person', 'people', 2),

  ('Hvilken dag ville du gerne opleve igen?', 'Which day would you like to live again?', 'opener', 'episode', 'the-day', 0),
  ('Hvornår har du fået en overraskelse, du aldrig glemmer?', 'When did you get a surprise you will never forget?', 'opener', 'episode', 'the-day', 0),
  ('Hvilken fest har du selv holdt, som du husker?', 'Which party that you held yourself do you remember?', 'opener', 'episode', 'the-day', 1),
  ('Hvornår har du danset hele natten?', 'When did you dance all night?', 'opener', 'episode', 'the-day', 1),
  ('Er der en tur eller en gåtur, du stadig tænker på?', 'Is there a trip or a walk you still think about?', 'opener', 'episode', 'the-day', 2),
  ('Hvilken morgen husker du, uden at vide helt hvorfor?', 'Which morning do you remember without quite knowing why?', 'opener', 'episode', 'the-day', 2),

  ('Hvornår sagde du ja til noget, du først var i tvivl om?', 'When did you say yes to something you were unsure about at first?', 'opener', 'turning_point', 'turning-point', 0),
  ('Hvordan var det at komme til et nyt sted at bo?', 'What was it like arriving at a new place to live?', 'opener', 'turning_point', 'turning-point', 1),
  ('Hvilken rejse har ændret, hvordan du ser på tingene?', 'Which journey changed how you see things?', 'opener', 'turning_point', 'turning-point', 1),
  ('Hvem mødte du tilfældigt, som kom til at betyde meget?', 'Who did you meet by chance who came to mean a lot?', 'opener', 'person', 'turning-point', 2),
  ('Hvornår var du det rigtige sted på det rigtige tidspunkt?', 'When were you in the right place at the right time?', 'opener', 'episode', 'turning-point', 2),

  ('Hvad har du lært dig selv, som du er glad for at kunne?', 'What have you taught yourself that you are glad you can do?', 'closing', 'core', 'proud', 0),
  ('Hvornår har du klaret noget, du ikke troede, du kunne?', 'When did you manage something you did not think you could?', 'closing', 'episode', 'proud', 0),
  ('Hvad har du lavet med dine hænder, som du stadig har?', 'What have you made with your hands that you still have?', 'closing', 'object', 'proud', 1),
  ('Hvad har du sat i gang, som andre har haft glæde af?', 'What have you started that others have enjoyed?', 'closing', 'episode', 'proud', 1),
  ('Hvem har du hjulpet godt på vej?', 'Who have you helped along the way?', 'closing', 'person', 'proud', 2),
  ('Hvornår har en anden gjort dig rigtig stolt?', 'When has someone else made you really proud?', 'closing', 'episode', 'proud', 2),

  ('Hvilket godt råd har du fået, som du stadig bruger?', 'What good advice have you been given that you still use?', 'closing', 'meaning', 'today', 0),
  ('Hvad gør du i dag, som du ikke turde, da du var yngre?', 'What do you do today that you did not dare to when you were younger?', 'closing', 'meaning', 'today', 0),
  ('Hvad laver du helst en søndag i dag?', 'What do you most like to do on a Sunday these days?', 'closing', 'everyday', 'today', 1),
  ('Hvilket sted er du allermest glad for at være i dag?', 'Which place are you happiest to be in these days?', 'closing', 'scene', 'today', 1),
  ('Hvad vil du gerne lære eller prøve?', 'What would you like to learn or try?', 'closing', 'everyday', 'today', 2),
  ('Hvem glæder du dig til at se mere af?', 'Who are you looking forward to seeing more of?', 'closing', 'person', 'today', 2)
),
inserted AS (
  INSERT INTO "questions" ("text", "category", "type", "narrator", "source", "topic_key", "topic_question")
  SELECT text, category, type, 'self', 'reserve-v1', topic_key, topic_question FROM v
  RETURNING "id", "text"
)
INSERT INTO "question_translations" ("question_id", "locale", "text", "status", "source_text")
SELECT inserted.id, 'en', v.en, 'machine', v.text
FROM inserted JOIN v ON v.text = inserted.text;
