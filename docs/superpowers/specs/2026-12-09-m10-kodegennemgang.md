# M10 kodegennemgang (#108): fund

Gennemgået 9. dec. 2026 med Fable, én app eller pakke ad gangen, på
arbejdstræet med de ucommittede ændringer. Kun læsning og grep; intet er
rettet, og typecheck, build og tests er ikke kørt. Fund markeret ✔ er
efterprøvet i koden ved stikprøve.

Issuet nævner `apps/inbound-mail`; appen hedder `apps/mail`. Den havde ingen
fund.

Næste skridt efter issuet: vi sorterer listen sammen, og hvert fund vi vil
rette, bliver et sub-issue under #108.

## Status 9. dec.: rettet

Resten af fundene er rettet samme dag. Typecheck, tests og build går igennem
for hele repoet (api 179, shared 103, app 3, mail 1 test). Intet er set i en
browser, og ingen jobs er kørt i en rigtig worker. Lint har tre fejl, som var
der i forvejen (`packages/db/src/schema/social.ts:94`,
`apps/api/src/costs/costs.service.ts:126`, `apps/app/src/lib/source-post.ts:24`).

**Rettet:** A1-A8, F (docs og kommentarer) og B-E i hver app. Fælles regler
ligger nu i `@storvify/shared` (jobnavne, feltgrænser, tidszone, gaveregler,
opslagsregler, `AiStep`), `@storvify/db` (`Tx`, `isUniqueViolation`,
`activeBookTextConsent`, `liveAudioAnswers`, `startBookWriting`) og
`@storvify/api-client` (`hasStatus`). Api og worker har hver én Supabase- og
Stripe-klient, og api har et mail-modul. App og admin har stibyggere, og web
har `appLinks`.

**Ændret adfærd med vilje:**
- Admin regner morgen/aften i dansk tid som api'en.
- Bogens link i biblioteket vælges efter trin, ikke status.
- `/b/{slug}` giver sidens almindelige 404.
- Transskription og kapitelønsker går gennem `hooks.after`, så support får
  mail, når loftet krydses.
- Admins fejllinjer har samme størrelse (15px), og prikker som skilletegn er
  blevet til luft.
- `memories.tsx` bruger samme mål som interviewet.

**Ikke rettet, og hvorfor:**
- Kolonner og tabeller, der skal væk (`recipient_info`, `ai_usage.confidence`,
  `feedback.rating`, `support_replies`, `generation_jobs`, A7): kræver en
  sammentræknings-migration et deploy senere, og SQL'en skal godkendes først.
  Trin 1 er lavet: api'en læser ikke længere `generation_jobs` og sender
  `failedJob: null`, og admin viser det ikke. Feltet i
  `AdminCustomerBookSchema` fjernes i trin 2 sammen med tabellerne. Tjekket i
  prod 9. dec.: `recipient_info`, `confidence` og `generation_jobs` er tomme;
  `feedback.rating` har 1 række og `support_replies` 2 (alle fra 10. nov.).
  Marc har sagt ja til at slette dem (9. dec.); `support_replies` blev
  flyttet til `support_messages` i migration 0023. Trin 2 (migration der
  dropper de fem, og feltet `failedJob` fjernes) laves først, når trin 1 er
  deployet. Ret derefter `docs/RETENTION.md` og tabellen i `docs/DOMAIN.md`.
- `ANTHROPIC_MODEL` i Infisical (Development og Production): slettes i
  Infisical, ikke i repoet.
- `noindex` i `apps/web/next.config.ts`: bliver til lancering (besluttet 9. dec.;
  Zero Trust er fjernet, men Storvify er ikke lanceret).
- Store omlægninger, der ikke kan efterprøves uden browser: samling af ark og
  modaler, opdeling af `BooksService`.
- Punkter markeret som tvivlsomme, og jobnavnet `'teaser'` (stod ikke i
  fundene).

## A. Fejl fundet undervejs (adfærd er forkert i dag)

1. **Rettet 9. dec.** ✔ **Privatlivssiden lover "Ingen sporing eller annoncer"**, men landingen
   kører Meta Pixel efter samtykke. `apps/web/lib/content.ts:474` og `:944`
   mod `packages/shared/src/legal.ts:73`. Ret teksten først.
2. **Rettet 9. dec.** ✔ **Sagsstatus vises forskelligt i admin.** Kundesiden har sin egen kæde
   (lukket > besvaret > læst > ny), mens api og sagslisten har lukket > ulæst >
   besvaret > læst. En besvaret sag sat tilbage til ulæst vises som "besvaret".
   `apps/admin/src/routes/customers.tsx:786` mod
   `apps/admin/src/routes/contact-requests.tsx:46` og
   `apps/api/src/support/support-threads.service.ts:48-56`.
3. **Rettet 9. dec.** ✔ **`canEditGreeting` i appen er strammere end api'en.** Klienten kræver
   `status === 'sent'` for print-gaver; api'en tillader rettelse, til gaven er
   indløst eller annulleret, også efter udløb.
   `apps/app/src/components/gifts/greeting-editor.tsx:13` mod
   `apps/api/src/gifts/gifts.service.ts:227-245`.
4. **Rettet 9. dec.** ✔ **Betalingssiden har 10 grundsider hardcoded**, selv om `BASE_PAGES`
   findes. `apps/app/src/pages/book/buy.tsx:107-109` mod
   `packages/shared/src/pricing.ts:10`.
5. **Rettet 9. dec.** ✔ **Prissiden tilbyder 40 sider**, men en bog kan højst blive grundsider
   + 15 (`MAX_EXTRA_PAGES`). `apps/web/lib/pricing.ts:20`.
6. ✔ **Delte bøger (`/b/{slug}`) kalder `GET /shared/:slug`, som ikke findes i
   api'en**, så ruten giver altid 404. `apps/web/app/b/[slug]/page.tsx:11`,
   `packages/api-client/src/client.ts:824-827`. Fjern eller byg, og henvis til
   et issue.
7. **`generation_jobs` skrives aldrig**, så admins `failedJob` er altid null.
   `packages/db/src/schema/jobs.ts:19-45`,
   `apps/api/src/customers/customers.service.ts:419-423`.
8. **`draft-check.ts` springer `hooks.before()` (budgetloftet) over** og laver
   sin egen marketing-klient, mens `marketingJev` i `apps/worker/src/ai/jev.ts:18`
   er ubrugt. Tre Scribe/ElevenLabs-kald skriver direkte i `ai_usage` uden
   loft-tjek (`transcription.processor.ts:100`, `chapter-request.processor.ts:199`,
   `book-voicing.ts:113`; lydens eget loft er bevidst).

## B. Duplikeret viden (samme regel flere steder)

Sorteret efter risiko: øverst det, hvor en glemt rettelse giver stille fejl.

1. ✔ **BullMQ-jobnavne og -indstillinger som løse strenge i api og worker:**
   `write-book` (tre steder med samme `attempts`/`backoff`), `gift-redeemed`,
   `order-paid`, `book`, `TRANSCRIBE_JOB`. Jobdata (`{ giftId }`, `{ orderId }`
   …) er håndskrevne uden skema. Saml i `packages/shared/src/queues.ts` som de
   øvrige. Upserten af `book_writings` står i både `books.service.ts:1389` og
   `outline.processor.ts:63`.
2. **"Aktivt samtykke til bogens tekst" står i fire queries**
   (`worker social.processor.ts:127` og `:209`, `social-drafts.processor.ts:462`,
   `api social.service.ts:514`). Et prædikat i `packages/db` ved siden af
   `realBook`/`isTester`.
3. **"Lydsvar der stadig ligger i Storage"** i `worker voice-sample.processor.ts:118`
   og `api voice.service.ts:150`, begge med kommentaren "ret begge steder".
4. **`ai_usage.step` er frie strenge** skrevet i ca. 8 filer og læst i
   `shared/costs.ts` (`STAGE_OF_STEP`), worker og api. En `AiStep`-type afledt
   af `STAGE_OF_STEP` på `AiHooks.after` og kolonnen.
5. **Gavekortregler:** leveringsdato-interval tre steder
   (`delivery-editor.tsx:19`, `gift-buy.tsx:105`, `gifts.service.ts:53`);
   "gavekortet er åbent" (`scheduled || sent`) fire steder i admin og app;
   `giftStatus` i TypeScript og i SQL (`customers.service.ts:204`). Prædikater i
   `packages/shared/src/gift.ts`.
6. ✔ **Feltgrænser fra zod-skemaerne gentaget som tal i `maxLength`** i app
   (ca. 15 steder) og admin (ca. 25). Kun `GIFT_MESSAGE_MAX`, `POST_CAPTION_MAX`
   og `QUESTION_PROMPTS_MAX` er konstanter. Eksportér grænserne fra shared.
   Samme slags: `MAX_SLIDES = 10`, brand-MIME-lister og tærskel-nøgler i admin;
   adgangskodens mindstelængde 6 fire steder i appen.
7. **Morgen/aften-reglen (`slotOf`, "før kl. 14")** i admin og api, med
   forskellig tidszone. `apps/admin/src/routes/social-week.tsx:13` mod
   `apps/api/src/social/social.service.ts:120`. Én `postSlotOf` i shared.
8. ✔ **"Aktive kommentarer" `['open','failed','sending']`** i
   `api comments.service.ts:53` og `admin social-comments.tsx:26`.
9. **Stripe Checkout for ekstra sider skrevet to gange**
   (`gifts.service.ts:144`, `sample.service.ts:250`), med hardcoded dansk/engelsk
   tekst uden om api'ens i18n.
10. **Promptversionens format `${id}@${version}`** bygges seks steder
    (`worker ai/steps.ts`, `api admin-follow-ups.service.ts:186`). Én
    `promptTag()` i `packages/prompts`.
11. **Ordtolerancen 15 %** står som tekst i `prompts/book-rules.ts:108` og som
    `LENGTH_TOLERANCE` i `shared/writing.ts:34`. Interpolér konstanten.
12. ✔ **Cookienavnet `sv_signed_in`** i app og web som løse strenge, mens de
    andre fælles cookies ligger i `shared/meta-pixel.ts`. Samme med
    UUID-regex'en for `?post=` (app, web, shared) og `utm_content`.
13. **Rutestier bygget i hånden:** ca. 60 steder i appen
    (`` `/books/${id}/sample` ``), admin (`/users/${id}` 8 gange), web
    (`/signup?lang=`, `/gifts?lang=`), og Meta Pixel matcher appens stier og
    webs slugs med regex. En stibygger pr. app (`lib/paths.ts`).
14. **Priser kun i web:** grundpris 249, abonnement 29/228, "249 kr." og
    "10 sider" skrevet direkte i teksten flere steder (`apps/web/lib/content.ts`).
    Flyt til `shared/pricing.ts` og interpolér.
15. **Dansk dato/tidszone:** `copenhagenDay` i worker er en kopi af
    `giftToday`; `'Europe/Copenhagen'` står ca. 14 steder.
16. **Mindre:** grunde til "Passer ikke?" skrevet af fra skemaet
    (`interview.tsx:2066`); svarets `kind` (`voice`/`text`) tre gange i shared;
    check-grænser i db (`between 0 and 2`, `1 and 5`) ved siden af konstanter i
    shared; interviewets bundpladser kopieret ind i `memories.tsx:424`;
    `Ask` → svarfelter fire steder; optagerfejl → tekst fem steder; `m:ss` tre
    lokale kopier ved siden af `clock()`; "set på enheden"-flag tre gange;
    token-generator to gange i api; `isUniqueViolation` to gange.

## C. Struktur

1. **Betaling bor i `SampleService`** (webhook for bøger og gavekort, pris,
   kvittering), og Stripe-klienten oprettes tre steder. Et `payments`-modul.
2. **Supabase-klienten med secret key oprettes 8 steder i api'en og 12 i
   workeren**, tre af dem pr. kald. "Find brugerens mail" står tre steder med
   forskellig fejlhåndtering. Én provider pr. app.
3. **`auth.users` læses både typet og med rå SQL**; "find bruger på mail" tre
   gange, og kun ét sted udelukker anonyme. Saml i `db/auth-users.ts`.
4. **`BrevoService` ligger i support og registreres i to moduler** (to
   instanser). Et `mail`-modul.
5. **Server-kode med netværkskald i `packages/shared`** (`sendBrevoMail`,
   `transcribe`, `posthogQuery`), som web, app og admin importerer. Ingen
   hemmeligheder, og app/admin-bundlerne indeholder det ikke, men web er ikke
   bekræftet. Overvej `packages/server`, eller mindst `"sideEffects": false`.
6. **Prompts uden for `packages/prompts`:** Jevs spørgsmål, fotoprompts og en
   hardcoded dansk omplacer-besked (`worker ai/steps.ts:588`, også for engelske
   bøger). SoMe-prompts versioneres med navnet, bogens prompts med registret.
7. **Transaktionstypen udledes i hånden fem steder.** Eksportér `Tx`/`Exec` fra
   `packages/db/src/client.ts`.
8. **Ark og modaler:** 17 dialoger i appen kopierer samme ramme
   (`useDragToClose`, håndtag, safe-area, backdrop), plus to andre varianter.
   Admin har fire håndbyggede paneler og daisyUI-modaler. Én `Sheet`/`Dialog`
   pr. app.
9. **Filer der importerer fra en anden side eller rute:** `invite.tsx` fra
   `gift-redeem.tsx`; admin-ruter fra hinanden (`mondayOf`, `formatMoney` …);
   formularklasser fra `support-page.tsx`. Flyt til `components/ui` eller `lib`.
10. **Request-bodies og tre svartyper håndskrevet i api-client** i stedet for
    shared-skemaer (`client.ts:337, 473, 528, 712, 784, 791`).
11. **Query-keys:** svar-nøglen bygges i hånden i `hooks.tsx:593` og `:603`; et
    omdøbt segment stopper invalidering uden fejl.
12. **`BooksService` er 1451 linjer** (tvivlsom; refaktorering, ikke fejl).

## D. Død kode (bekræftet med grep)

- api-client: `useHealth`, `useSendContactRequest`, `health`, `support.contact`,
  `shared.get` og deres query-keys.
- shared: `nextMainQuestion`, `bookExtraPrice` (kun egne tests),
  `FREE_TALK_MINIMUM_MINUTES`.
- prompts: `chapterWriterDaV1`/`EnV1` (hele `chapter-writer.ts`),
  `bookReadDaV1`/`EnV1`, `listTemplates`, `BOOK_RULES_VERSION`.
- db: kolonnerne `books.recipient_info`, `ai_usage.confidence`,
  `feedback.rating`; `support_replies`; afhængigheden `@electric-sql/pglite` i
  `packages/db/package.json`. Kolonner droppes i en sammentræknings-migration
  (udvid/træk sammen).
- worker: `ANTHROPIC_MODEL` og `API_URL` i pick-listen (✔ ingen læser dem;
  `ANTHROPIC_MODEL` også i rodens `.env.schema:104` og Infisical).
- app: ruterne `/payment` og `/books/:id/edit` (`BookStatus 'editing'` sættes
  aldrig), `PlaceholderPage`, i18n-nøglerne `guide.label` og
  `continue.button.voice`.
- admin: `ResultsIcon`, i18n-nøglerne `brand`, `editor.tooShort`,
  `contact.allTopics`.
- api: `apps/api/assets/brugertest-2.pdf`.
- Unødige `export` i alle apps (kun brugt i egen fil); se agenternes lister,
  hvis vi tager dem.

## E. Mønstre gjort på flere måder

- Jev-prisblokken gentaget syv gange i `worker ai/jev.ts`; tre ens
  marketing-hooks. En `ask()` og `marketingAiHooks()` i `ai/budget.ts`.
- `ReturnType<typeof useI18n>['t']` ca. 10 steder i appen; `Locale`
  håndskrevet i app og admin ved siden af shared.
- Fejllinje efter mutation i admin med tre klassesæt; dato inline ved siden af
  `formatDate`; " · " ti steder trods `Spaced`.
- `error instanceof ApiError && error.status === N` 25+ steder.
- Query strings bygges på tre måder i `client.ts`.
- Offentlig URL til `social-media`-bucket bygges i hånden fire steder.
- Web: `container` defineret 7 gange, logoets S tegnet inline tre gange, hex
  i stedet for tema-farver.

## F. Docs der ikke passer med koden

- `docs/ARCHITECTURE.md` siger TanStack Router (appen bruger `react-router`) og
  next-intl (web bruger `lib/content.ts`), og EUR/USD på storvify.com (web viser
  DKK).
- Kommentarer i appen peger på `routes/*.tsx`, som ikke findes.
- `apps/web/next.config.ts:25` sætter `noindex` "midlertidigt indtil
  lancering". Tjek om den skal fjernes til afleveringen.

## Vurderet og ikke meldt

- Kopierne af `DatePicker`, `TimePicker`, `Spaced` og i18n-provideren i admin
  er bevidste (apps deler ikke komponenter, ingen `packages/ui`).
- Rækketyper afledes korrekt med `$inferSelect`; status-checks i db kommer fra
  zod-enums via `oneOf`.
- Al datahentning i app og admin går gennem api-client; ingen direkte
  tabelskrivning til Supabase.
- Web overholder grænserne (kun `@storvify/shared`, ingen hemmelige nøgler).
