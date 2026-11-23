# Feedback fra henvendelser – plan

**Status:** Del 1 og 2 bygget 23. nov. 2026 (uden "Citér i svar"). Del 3 er
plan.

**Mål:** God feedback, der kommer ind som en henvendelse (uanset om kunden
selv ved, at det er feedback), kan løftes over i feedback-puljen med ét klik
fra den enkelte besked. Senere sorterer en AI feedbacken og laver et
GitHub-issue til den rigtige person. Samtidig deles admin-menuen op i grupper.

Tre dele, der kan bygges hver for sig og i den rækkefølge:

1. Menuen i grupper (kun klient, lille).
2. Handlinger på hver besked, med "Opret feedback" som den første.
3. AI-sortering og issues (senere).

---

## 1. Menuen i grupper

I dag står otte punkter i én lang kolonne i `apps/admin/src/components/sidebar.tsx`.
Forslag: tre grupper øverst og en lille gruppe i bunden, adskilt af en tynd
streg og en lille overskrift (ikke klikbar).

| Gruppe | Punkter | Hvorfor |
| --- | --- | --- |
| (ingen overskrift) | Overblik, Analytics | Tallene, man åbner admin for |
| Kunder | Henvendelser, Brugere | Det daglige arbejde med kunderne |
| Bogen | Spørgsmålsbank, Opfølgning | Indholdet i interviewet |
| Produkt (i bunden) | Feedback, Log | Det, vi kigger på, når vi planlægger, ikke hver dag |

- Produkt-gruppen skubbes ned med `mt-auto`, så den står over © i bunden.
  På små skærme (skuffen) står den bare under de andre.
- Ulæst-tælleren bliver på Henvendelser og Feedback som i dag.
- `navItems` bliver en liste af grupper `{ label?, items }`. Rækkefølgen og
  grupperne står ét sted (sidebar.tsx), router.tsx er uændret.
- Overskrifterne i `apps/admin/src/i18n/{da,en}.json` (`nav.group.customers`,
  `nav.group.book`, `nav.group.product`).

**Verificér:** typecheck og build, og se menuen i browseren i lyst og mørkt
tema og i skuffen på mobil.

---

## 2. Handlinger på hver besked

Hver besked i en sag (`MessageItem` i `apps/admin/src/components/reply-thread.tsx`)
får en lille knap ud for beskeden (ikon, `react-icons` via `icons.tsx`), der
åbner en menu. Knappen vises ved hover på desktop og altid på touch.

Handlinger i første omgang:

- **Opret feedback** (kun på kundens beskeder, `direction = 'in'`).
- **Kopiér tekst** – det nye i beskeden til udklipsholderen.
- **Citér i svar** – sætter beskeden ind som citat i svarfeltet. Ikke bygget:
  svarfeltet ejer selv sin tekst, så det kræver, at tilstanden løftes op.

Andre kandidater, som ikke er med nu: "Åbn kunden under Brugere", "Markér som
vigtig". Kun hvis vi savner dem.

### Opret feedback

Et klik åbner et lille ark (samme mønster som de andre ark i admin) med:

- **Tekst:** udfyldt med beskedens nye tekst. Kan rettes, så man kun tager
  den del, der er feedback, og fjerner navne, mail osv.
- **Emner:** de samme emner som på appens feedback-side (`FeedbackTopicSchema`),
  mindst ét.
- Knappen "Opret feedback".

Feedbacken lander i den samme liste under Feedback som i dag, med et mærke
"Fra henvendelse #1042", der linker tilbage til sagen. Den tæller som læst (en
af os har lige skrevet den). Beskeden i sagen får et lille mærke "Feedback
oprettet", så man ikke opretter den to gange.

### Data (udvid, så træk sammen)

`feedback` er i dag bygget til appens formular: `user_id` er påkrævet, og
`may_contact` er brugerens eget valg. En mail til support@ har ikke altid en
bruger. Migration (kun udvidelser):

- `source_message_id uuid unique references support_messages(id) on delete cascade`
  – beskeden, feedbacken blev lavet ud fra. Unik, så en besked kun bliver til
  én feedback. Slettes sagen eller brugeren, forsvinder feedbacken med.
- `created_by uuid references auth.users(id) on delete set null` – hvem af os
  der oprettede den. Null for feedback fra appen.
- `user_id` bliver valgfri (`drop not null`). Sat, når sagen har en bruger.
- Check: `user_id is not null or source_message_id is not null`.
- `may_contact = false` for feedback fra en henvendelse. Vi svarer i sagen,
  ikke på feedbacken, så der oprettes ingen ny tråd fra den.
- `locale` = sagens `locale ?? 'da'`.

### API (`apps/api/src/support`)

- `POST /admin/support/messages/:id/feedback` med `{ message, topics }`
  (zod-skema i `packages/shared`, samme som klienten bruger). Kun på
  indgående beskeder (ellers 400); 409, hvis beskeden allerede er blevet til
  feedback.
- Admin-listen over feedback får `source: { threadNumber } | null`, og
  beskederne i en sag får `feedbackId: string | null`.

### Tests (én pr. regel)

1. En kundebesked bliver til feedback med tekst og emner, og ligger i listen.
2. Samme besked to gange giver 409.
3. Vores egen (udgående) besked kan ikke blive til feedback.
4. Slettes sagen, slettes feedbacken med.

### Docs, der skal rettes, når det bygges

- `docs/DOMAIN.md` (Sager): feedback kan oprettes fra en kundebesked.
- `docs/RETENTION.md`: feedback følger nu brugeren **eller** beskeden, den
  kom fra.

---

## 3. Senere: AI sorterer feedback og laver issues

Ikke besluttet i detaljer. Retningen:

1. Ny feedback (fra appen eller fra en henvendelse) sendes til en AI, der
   vurderer, hvad den handler om:
   - **UX** → Mikkel (`LarryTP`)
   - **Backend** → Marc (`MarcMadeIt`)
   - **Frontend** → Tobias (`SorenSpark`)
2. AI'en foreslår også en titel og en kort beskrivelse til et issue.
3. I admin ser man forslaget på feedbacken (område, person, titel) og trykker
   "Opret issue". Så opretter api'en et issue i `Storvify/storvify` med den
   person som assignee og et label for området, og gemmer issue-nummeret på
   feedbacken. Mennesket godkender, AI'en opretter ikke selv.
4. Når det har kørt et stykke tid og ramt rigtigt, kan vi overveje at lade
   den oprette issues uden godkendelse.

Det, der skal afklares, før vi bygger det:

- **Model:** et typed valg (område + tillid) passer til Jev (TypeSafe);
  titel og tekst til issuet passer til Claude. Se `docs/BOOK_PIPELINE.md` for,
  hvordan AI-kald gøres i dag.
- **GitHub:** en GitHub App eller et fint afgrænset token kun til issues, som
  en ny nøgle i Infisical og kun i api'ens pick-liste.
- **Persondata:** kundens tekst må ikke ryge ukritisk over i GitHub. Issuet
  skal have AI'ens omskrevne tekst uden navne og mails, plus et link til
  feedbacken i admin. GitHub er en ny tredjepart → `docs/RETENTION.md`.
- **Fordelingen** (område → person) står ét sted i koden, ikke i prompten.
