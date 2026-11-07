# Oprydning

Gæld, vi kender, og hvornår den fjernes. Listen tages med hele vejen: hver
fase eller større ændring slutter med at se den igennem.

## Regler

- **Ryd op efter dig selv i samme ændring.** Kode, nøgler og tabeller, som en
  ændring gør overflødige, fjernes i den. Kan det ikke ske med det samme
  (fx fordi gamle apps stadig bruger det), kommer det på listen her.
- **Udvid først, træk sammen bagefter** (PROJECT.md). En kolonne eller værdi,
  der er udfaset, fjernes i en senere migration, mindst ét deploy efter den
  kode, der holdt op med at bruge den. Det punkt står her, til det er gjort.
- **Hvert punkt har en grund og et tidspunkt.** "Når fase 5-6 er bygget" er
  et tidspunkt. "Engang" er ikke.
- **Et fjernet punkt slettes fra listen** i samme commit, som fjerner gælden.

## Listen

| Hvad | Hvorfor | Hvornår |
| --- | --- | --- |
| `books.setup_step` | Udfaset; næste trin udledes af `book_setup_steps` | Næste migration (koden har ikke brugt den i flere deploys) |
| `'voice'` i `book_setup_steps` (rækker og check-constraint) | Trinnet er udgået | Samme migration som `books.setup_step` |
| `generation_jobs` | Tabellen bruges ikke. Hvert trin har sin egen status-tabel | Sammen med samlingen af status-tabellerne nedenfor |
| `story_bibles`, `book_outlines`, `book_writings` | Samme mønster tre gange (status, fejl, prompt-version). Kan måske blive én tabel med ét trin pr. række | Når fase 5-6 er bygget og viser, om mønsteret passer dem |
| `books.status` (stilladset) | Sættes ikke af noget. Bogkortets undertekst og link bygger stadig på den, så alle bøger står som "Klar til første samtale" | Når bogkortet bruger `progress` og `flow` i stedet, eller statusserne følger målflowet i `docs/DOMAIN.md` |
| `chapter-writer` v1 i `@storvify/prompts` | Aldrig brugt af en bog; v2 har afløst den | Kan fjernes nu |
| `ANTHROPIC_MODEL` i `.env.schema` og workerens pick-liste | Bruges ikke; modellen står i koden pr. opgave | Kan fjernes nu (også i Infisical) |
| `Book.templateId` som `z.string()` | `CreateBook` bruger enum'en. To sandheder om samme felt | Når gamle apps ikke længere kan få en ukendt bogtype (se `docs/BOOK_FLOWS.md`) |
| Optagefeltet i `interview.tsx` og `memories.tsx` | Næsten ens kode to steder | Hvis det kommer et tredje sted, eller de skal ændres sammen |
