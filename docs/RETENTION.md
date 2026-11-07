# Data og levetid

Hvordan data i Storvify bliver til, lever og slettes. Folks livshistorier og
stemmer er det mest følsomme, vi har, så hvert stykke data har et formål, en
levetid og en mekanisme, der sletter det. Reglerne for rå lyd og sletning af
en bog står i detaljer i `docs/DOMAIN.md`; her er overblikket.

## Principper

- **Gem kun det, bogen eller kunden har brug for.** Når data har gjort sit
  arbejde, slettes det. Rå lyd er værdiløs, når den er skrevet ned og stemmen
  er klonet.
- **Data følger bogen eller brugeren.** Alt om en bog hænger på `books.id`
  med `on delete cascade`, så én sletning af bogen tager resten med. Det, der
  hører til brugeren (stemmen, profilen, feedback), hænger på brugeren.
- **Afledt før rå.** Al AI kører på tekst, aldrig på lyd. Det, der kan
  laves igen fra noget, vi beholder, gemmes ikke længere end nødvendigt.
- **Soft delete, så purge.** En sletning skjuler data straks og fjerner det
  helt efter en frist, så en fejl kan nås at fortryde.
- **Tredjeparter får det mindst mulige.** Anthropic får tekst, ElevenLabs lyd
  og tekst til oplæsning, DeepL aldrig brugernes indhold.
- **Aldrig indhold i logs.** Logs og køjob indeholder id'er og tal, ikke svar,
  fakta eller tekst.

## Når der bygges noget nyt

Hver ny tabel, fil eller integration, der gemmer eller sender brugerdata,
svarer på fem spørgsmål i samme ændring og får en række i tabellen nedenfor:

1. Hvad er formålet?
2. Hvor længe skal det leve, og hvad udløser sletningen?
3. Følger det bogen eller brugeren (cascade), eller skal noget slette det?
4. Sendes det til en tredjepart, og hvad gemmer de?
5. Hvad skal ske med det, når teksten låses, eller bogen slettes?

## Bogens data

| Data | Hvor | Lever til | Slettes af | Bygget |
| --- | --- | --- | --- | --- |
| Rå lyd | Storage `audio` | Transskriberet og klonet, senest 7 dage | Retention-jobbet hver time | Ja (7 dage). Sletning lige efter brug: nej |
| Svar og transskriptioner | `interview_messages` | Så længe bogen findes | Cascade, når bogen purges | Ja |
| Story bible | `story_bibles`, `story_facts` | Så længe bogen findes. Sandheden, bogen og rettelser bygger på | Cascade | Ja |
| Dispositionsforslag | `book_outlines.proposals` | De fravalgte forslag har ingen værdi, når teksten er låst | Plan: ryddes til det valgte ved lås | Nej |
| Skrivebrief | `book_writings.brief` | Bruges kun under skrivningen | Plan: ryddes ved lås | Nej |
| Kapitler | `book_chapters` | Så længe bogen findes | Cascade | Ja |
| Fund fra tjek | `book_chapters.issues` | Til fejlene er rettet og kvalitetskøen har set dem | Plan: ryddes ved lås | Nej |
| Pris pr. kald | `ai_usage` | Så længe bogen findes. Indeholder intet indhold | Cascade | Ja |
| Slettet bog | `books.deleted_at` | 30 dage (`DELETED_BOOK_PURGE_DAYS`) | Retention-jobbet dagligt | Ja |

## Brugerens data

| Data | Hvor | Lever til | Slettes af | Bygget |
| --- | --- | --- | --- | --- |
| Stemmeklon | ElevenLabs | Efter brug, eller 30 dage uden køb, medmindre brugeren gemmer den | Plan | Nej |
| Profil og konto | `profiles`, Supabase Auth | Til brugeren sletter kontoen | Plan: sletning af konto med alle bøger | Nej |
| Anonym smagsprøve | Supabase Auth | 30 dage uden konto | Plan | Nej |
| Feedback | `feedback` | Følger brugeren | Cascade | Ja |
| Kontakthenvendelser | `contact_requests` | Ikke besluttet. Forslag: 12 måneder efter sidste svar | Plan | Nej |

## Drift

| Data | Lever til | Bemærkning |
| --- | --- | --- |
| Køjob (Redis) | Gennemførte job fjernes straks (`removeOnComplete`) | Fejlede job bliver liggende. Plan: `removeOnFail` efter 7 dage. Job indeholder kun id'er |
| Logs | Coolifys rotation | Kun id'er og tal |
| Backups | Supabases rotation | Slettet data ligger i backups til de roterer. Skal stå i privatlivspolitikken |

## Tredjeparter

| Hvem | Får | Skal afklares |
| --- | --- | --- |
| Anthropic | Svar, fakta og bogens tekst | Opbevaring og databehandleraftale, og om nul-opbevaring er relevant |
| ElevenLabs | Rå lyd (transskription), tekst og stemme (oplæsning) | Opbevaring af lyd og stemme hos dem, og sletning af klonen via API |
| TypeSafe (Jev) | Påstande og fakta, når Jev tages i brug | Databehandleraftale og hvor data behandles (`docs/BOOK_PIPELINE.md`) |
| DeepL | Kun vores egne tekster | Må aldrig få brugernes indhold på Developer-planen |

## Når teksten låses

Låsen er det naturlige sted at rydde op i det, der kun var til for at skrive
bogen: fravalgte dispositionsforslag, skrivebriefen og fundene fra tjek.
Svar, story bible og kapitler bliver, fordi rettelser efter låsen og
genindspilning bygger på dem.

## Udfasning i skema og kode

Det, der er udfaset, men ikke fjernet endnu. Udvid først og træk sammen
bagefter (PROJECT.md): en kolonne fjernes mindst ét deploy efter den kode,
der holdt op med at bruge den. Et punkt slettes her i samme commit, som
fjerner det.

| Hvad | Hvorfor | Hvornår |
| --- | --- | --- |
| `books.setup_step` | Næste trin udledes af `book_setup_steps` | Næste migration |
| `'voice'` i `book_setup_steps` | Trinnet er udgået | Samme migration |
| `generation_jobs` | Bruges ikke; hvert trin har sin egen status | Sammen med status-tabellerne nedenfor |
| `story_bibles`, `book_outlines`, `book_writings` | Samme mønster tre gange. Måske én tabel med ét trin pr. række | Når fase 5-6 viser, om mønsteret passer |
| `books.status` (stillads) | Sættes ikke; bogkortet viser derfor "Klar til første samtale" for alle | Når bogkortet bruger `progress` og `flow` |
| `chapter-writer` v1 | Aldrig brugt af en bog | Nu |
| `ANTHROPIC_MODEL` | Bruges ikke; modellen står i koden pr. opgave | Nu (også i Infisical) |
