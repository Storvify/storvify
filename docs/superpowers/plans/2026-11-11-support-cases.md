# Sager i Hjælp – implementeringsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** En henvendelse bliver en sag, kunden kan se og skrive videre i under Hjælp, med vedhæftede filer, mails med link til sagen, og en sag vi kan lukke og genåbne.

**Architecture:** Sagen er den eksisterende `support_threads`-række; der kommer ingen ny "sag"-tabel. Nye kolonner `closed_at` og `customer_read_at`, en ny tabel `support_attachments` og en privat bucket `support-attachments`. En ny `CasesService` i `apps/api/src/support` giver kunden sine egne tråde (`user_id = kunden`, ikke feedback). Mails sendes fortsat som ren tekst via `BrevoService`, nu med link til `${APP_URL}/help/cases/{number}`.

**Tech Stack:** NestJS, Drizzle (Postgres/Supabase), Supabase Storage, zod, Brevo, React + TanStack Query, daisyUI, vitest + PGlite.

**Spec:** Ingen separat spec. Kravene står herunder (fra samtalen 2026-11-11):

1. Når kunden skriver via "Skriv til os", oprettes en sag, og kunden får en bekræftelsesmail med link til sagen.
2. Når vi svarer, får kunden en mail med hele svaret og et link til sagen. Mailen lægger op til at svare via linket frem for at svare på mailen. Svar på mailen virker fortsat.
3. Kunden ser sine sager på Hjælp og kan åbne en sag som en tråd.
4. Kunden kan skrive videre i sagen fra appen og vedhæfte filer (Supabase Storage).
5. Vi kan lukke en sag i admin og genåbne den.
6. Kunden ser henvendelser fra "Skriv til os" og mails til support@ fra sin login-mail. Feedback-tråde vises ikke.

## Global Constraints

- Kommentarer, commit-beskeder og docs på dansk. UI-tekst kun i `apps/app/src/i18n/{da,en}.json` og `apps/admin/src/i18n/da.json`. Mailtekst i `apps/api/src/support/i18n/{da,en}.json`.
- Al logik i `apps/api`. Bucket'en er privat uden policies; kun api'en læser og skriver med den hemmelige nøgle. Filer hentes via signerede URL'er (60 sek.).
- Ingen nye env-nøgler. `APP_URL` og `BREVO_API_KEY` findes allerede i api'ens pick-liste.
- Skemaændringer er rene udvidelser (nye kolonner/tabel). `POST /contact` bliver stående uændret, så gamle bundles virker; ny `POST /support/cases` bruges af den nye app. `/contact` fjernes i et senere deploy.
- En kunde ser kun tråde med `user_id = kunden` og `origin <> 'feedback'`. Alt andet giver 404 (ikke 403), så sagsnumre ikke kan prøves af.
- Kunden ser kun beskeder med status `received` eller `sent` (aldrig `sending`/`failed`).
- Vedhæftninger: højst 3 pr. besked, højst 10 MB pr. fil, typer `image/jpeg`, `image/png`, `image/webp`, `image/heic`, `application/pdf`. Samme grænser i bucket'en og i api'en (ét sted: `packages/shared/src/support.ts`).
- En ny besked i en sag (fra kunden i appen, fra kunden på mail, eller fra os) genåbner sagen (`closed_at = null`).
- Tests: én pr. regel, mod adfærd, PGlite som i `apps/api/src/support/inbound-mail.test.ts`. Bliv på `Tobias`-branchen. Commit efter hver opgave.
- Aldrig indhold i logs: kun id'er, status og tal.

## Review Focus

1. **En anden kundes sag:** `GET /support/cases/1042` for en sag, der ikke er ens egen, giver 404 – også for feedback-tråde og mail-tråde uden bruger. → test i Task 2.
2. **En andens vedhæftning:** et `attachmentId`, der hører til en anden tråd eller allerede er brugt, afvises med 400, og en signeret URL udleveres kun til trådens kunde eller til admin. → test i Task 3.
3. **Mail-tråd uden bruger:** vores svar på en mail fra en ukendt afsender må ikke have et link til appen (de kan ikke se sagen). → test i Task 4.
4. **Svar på mail i en lukket sag:** kundens svar via mail (inbound) genåbner sagen, ligesom svar i appen. → test i Task 5.
5. **Upload, der aldrig bliver sendt:** en fil uploadet uden at beskeden sendes, må ikke ligge for evigt. → oprydning i Task 7.

---

## Filer

| Fil | Ansvar |
| --- | --- |
| `packages/shared/src/support.ts` | Kundens sagstyper, vedhæftningsgrænser, `caseUrl`, `closed` i admin |
| `packages/db/src/schema/support.ts` | `closedAt`, `customerReadAt`, tabellen `supportAttachments` |
| `packages/db/drizzle/0027_support_cases.sql` | Migration (genereret) + bucket (håndskrevet nederst) |
| `apps/api/src/support/support-storage.ts` | Lille wrapper om bucket'en (upload, signeret URL, slet), så tests kan fake den |
| `apps/api/src/support/cases.service.ts` / `cases.controller.ts` | Kundens sager, svar, vedhæftninger |
| `apps/api/src/support/support-mail.ts` + `i18n/{da,en}.json` | Bekræftelse og footer på svar |
| `apps/api/src/support/support-threads.service.ts` | Luk/genåbn, footer på svar, vedhæftninger i admin |
| `apps/api/src/support/inbound-mail.service.ts` | Genåbner ved svar |
| `apps/api/src/support/cases.test.ts` | Reglerne |
| `packages/api-client/src/client.ts`, `hooks.tsx` | Kald og hooks |
| `apps/app/src/routes/help.tsx`, `case.tsx`, `contact.tsx`, `router.tsx` | UI |
| `apps/admin/src/routes/contact-requests.tsx` | Luk/genåbn, filter, vedhæftninger |
| `apps/worker/src/retention/retention.processor.ts` | Oprydning af filer |
| `docs/RETENTION.md`, `docs/DOMAIN.md` | Ny bucket/tabel, sagens status |

---

### Task 1: Skema, migration og delte typer

**Files:**
- Modify: `packages/db/src/schema/support.ts`, `packages/shared/src/support.ts`
- Create: `packages/db/drizzle/0027_support_cases.sql` (via `pnpm --filter @storvify/db drizzle-kit generate`, bucket-SQL tilføjes nederst i hånden som i `0024_sample_and_orders.sql`)

**Interfaces – Produces:**
- `supportThreads.closedAt: timestamp | null`, `supportThreads.customerReadAt: timestamp | null`
- Tabel `supportAttachments { id uuid pk, threadId → supportThreads cascade, messageId → supportMessages cascade nullable, name text, mimeType text, size integer, storagePath text unique, createdAt }`, index på `(threadId)` og `(messageId)`. `messageId` er null, indtil beskeden sendes.
- Shared:
  - `SUPPORT_ATTACHMENT_BUCKET = 'support-attachments'`, `SUPPORT_ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024`, `SUPPORT_ATTACHMENTS_PER_MESSAGE = 3`, `SupportAttachmentMimeSchema = z.enum([...5 typer fra Global Constraints])`
  - `SupportAttachmentSchema { id, name, mimeType, size }`
  - `SupportMessageSchema` får `attachments: SupportAttachment[]`
  - `CaseStatusSchema = z.enum(['waiting', 'answered', 'closed'])` – `closed` hvis `closedAt`; ellers `waiting`, hvis seneste synlige besked er fra kunden, og `answered`, hvis den er fra os
  - `CustomerCaseSchema { number, subject, topic: ContactTopic | null, status, unread: boolean, createdAt, lastMessageAt }`
  - `CustomerCaseMessageSchema { id, direction, text, createdAt, attachments }` (ingen mails, intet staff-navn: udgående vises som "Storvify")
  - `CustomerCaseDetailSchema = CustomerCaseSchema.extend({ messages })`
  - `ReplyCaseSchema { body: trim 1–5000, attachmentIds: z.array(z.uuid()).max(SUPPORT_ATTACHMENTS_PER_MESSAGE).default([]) }`
  - `CreateCaseSchema = CreateContactRequestSchema` (alias; samme felter)
  - `caseUrl(appUrl: string, number: number): string` → `${appUrl}/help/cases/${number}`
  - `ContactStatusSchema` får `'closed'`; `AdminThreadSchema` får `closedAt`; `UpdateAdminThreadSchema` får `closed: z.boolean()`

- [ ] **Step 1:** Tilføj kolonner, tabel og shared-typer som ovenfor.
- [ ] **Step 2:** Generér migrationen og tilføj nederst:

```sql
-- Håndskrevet: privat bucket til vedhæftninger i sager. Samme grænser som
-- packages/shared/src/support.ts. Adgang kun via api med signerede URL'er.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('support-attachments', 'support-attachments', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'])
on conflict (id) do nothing;
```

- [ ] **Step 3:** Kør `pnpm typecheck` og `pnpm --filter @storvify/api test`. Forventet: grønt (inbound-testene bruger skemaet via `generateMigration`).
- [ ] **Step 4:** Commit: `Sager: kolonner til lukning og læst, tabel og bucket til vedhæftninger`

---

### Task 2: Kundens sager i api'en

**Files:**
- Create: `apps/api/src/support/cases.service.ts`, `cases.controller.ts`, `cases.test.ts`
- Modify: `support.module.ts`, `support.service.ts` (opret-logikken flyttes til en metode, begge ruter kalder)

**Interfaces – Consumes:** Task 1. **Produces** (alle bag `AuthGuard`):
- `POST /support/cases` (body `CreateCaseSchema`) → `CustomerCase`. Samme oprettelse og rate-limit som `POST /contact`, men returnerer sagen. `SupportService.createContactRequest` returnerer `{ threadId, number }`; `POST /contact` ignorerer det og svarer stadig 204.
- `GET /support/cases` → `CustomerCase[]`, sorteret efter `lastMessageAt desc`
- `GET /support/cases/:number` → `CustomerCaseDetail`; sætter `customerReadAt = now()`
- `POST /support/cases/:number/messages` (body `ReplyCaseSchema`) → `CustomerCaseDetail`. Indsætter `direction 'in'`, `status 'received'`, `fromEmail = thread.customerEmail`, `subject = thread.subject`; sætter `lastMessageAt = now()`, `readAt = null`, `handledAt = null`, `closedAt = null`. Samme rate-limit (10/time) talt på kundens indgående beskeder.
- `CasesService.ownThread(userId, number): Promise<typeof supportThreads.$inferSelect>` – kaster `NotFoundException`, hvis ikke kundens eller `origin = 'feedback'`.

`unread` = der findes en udgående `sent`-besked med `createdAt > coalesce(customerReadAt, '-infinity')`.

- [ ] **Step 1: Skriv testene** i `cases.test.ts` (opsætning kopieres fra `inbound-mail.test.ts`):

```ts
it('kunden ser kun sine egne henvendelser og mails, ikke feedback-tråde', ...)
  // to brugere; A har en kontakt-tråd, en mail-tråd og en feedback-tråd; B har en kontakt-tråd
  // expect((await cases.list(A)).map((c) => c.number)).toEqual([mailNr, kontaktNr])
it('en andens sag, en feedback-tråd og en ukendt sag giver 404', ...)
  // await expect(cases.detail(A, bNumber)).rejects.toBeInstanceOf(NotFoundException) – og for feedbackNr og 99999
it('status følger seneste synlige besked og lukning', ...)
  // efter oprettelse: 'waiting'; efter threads.reply: 'answered'; efter update({closed:true}): 'closed'
it('en fejlet udgående besked vises ikke for kunden', ...)
  // brevo.send returnerer null → detail.messages har kun kundens besked, status 'waiting'
it('nyt svar er ulæst, indtil kunden åbner sagen', ...)
  // efter reply: list()[0].unread === true; efter detail(): false
it('kundens svar gør sagen ny i admin', ...)
  // efter threads.update(id, {handled:true}) og cases.reply(...): admin detail readAt === null && handledAt === null
```

- [ ] **Step 2:** `pnpm --filter @storvify/api test cases` → FAIL (`CasesService` findes ikke).
- [ ] **Step 3:** Implementér service og controller. Kontrollerens `:number` parses med `ParseIntPipe`.
- [ ] **Step 4:** Kør testene → PASS. `pnpm typecheck`.
- [ ] **Step 5:** Commit: `Api: kunden kan se og svare i sine sager`

---

### Task 3: Vedhæftede filer

**Files:**
- Create: `apps/api/src/support/support-storage.ts`
- Modify: `cases.service.ts`, `cases.controller.ts`, `support-threads.service.ts` (`messages()` læser vedhæftninger), `admin-support.controller.ts`, `cases.test.ts`

**Interfaces – Produces:**
- `@Injectable() SupportStorage { upload(path: string, file: Buffer, mimeType: string): Promise<void>; signedUrl(path: string): Promise<string>; remove(paths: string[]): Promise<void> }` – bruger `createClient(ENV.SUPABASE_URL, ENV.SUPABASE_SECRET_KEY).storage.from(SUPPORT_ATTACHMENT_BUCKET)`, signerede URL'er i 60 sek.
- `POST /support/cases/:number/attachments` – rå body som `voice.controller.ts` (`Content-Type` = filens type, header `X-File-Name` URL-encodet) → `SupportAttachment`. Afviser forkert type (415), for stor/tom fil (413/400). Sti: `{threadId}/{attachmentId}`. Filen uploades før rækken.
- `POST /support/cases/:number/messages` med `attachmentIds`: hvert id skal høre til samme tråd og have `messageId = null`, ellers 400. Sættes til den nye besked i samme transaktion.
- `GET /support/attachments/:id` → `{ url }` (kun trådens kunde, ellers 404). `GET /admin/support/attachments/:id` → `{ url }` (admin-guard som resten af admin-controlleren).
- `SupportMessage.attachments` og `CustomerCaseMessage.attachments` udfyldes.

- [ ] **Step 1: Skriv testene** (fake `SupportStorage` med et `Map<path, Buffer>`):

```ts
it('en vedhæftning kommer med på beskeden og kan hentes af kunden og admin', ...)
it('en vedhæftning fra en anden tråd eller én, der allerede er brugt, afvises', ...)
  // expect(cases.reply(A, nr, { body: 'x', attachmentIds: [fremmedId] })).rejects.toBeInstanceOf(BadRequestException)
it('en anden kunde får ikke en URL til filen', ...)
  // expect(cases.attachmentUrl(B, id)).rejects.toBeInstanceOf(NotFoundException)
it('forkert filtype og for stor fil afvises', ...)
```

- [ ] **Step 2:** Kør → FAIL. **Step 3:** Implementér. **Step 4:** Kør → PASS, `pnpm typecheck`.
- [ ] **Step 5:** Commit: `Api: vedhæftede filer i sager (Supabase Storage)`

---

### Task 4: Mails med link til sagen

**Files:**
- Create: `apps/api/src/support/support-mail.ts`, `apps/api/src/support/i18n/da.json`, `en.json`
- Modify: `support.service.ts` (bekræftelse efter oprettelse), `support-threads.service.ts` (`send()` tilføjer footer), `cases.test.ts`

**Interfaces – Produces:**
- `confirmationMail(locale: Locale, input: { name: string; number: number; url: string }): { subject: string; body: string }`
- `replyFooter(locale: Locale, url: string): string` – tilføjes kun i mailen, ikke i den gemte besked.

Regler:
- Bekræftelsen sendes efter transaktionen via `brevo.send({ to, subject, body, replyTo: replyAddress(token) })`. Fejler Brevo, fejler oprettelsen **ikke** (sagen findes; det logges uden indhold). Bekræftelsen gemmes ikke som besked i tråden.
- Footer kun, når tråden har `userId` og `origin <> 'feedback'`. Sproget er `thread.locale ?? 'da'`.

Tekst (da; en tilsvarende):

```json
{
  "confirmation.subject": "Vi har modtaget din henvendelse #{number}",
  "confirmation.text": "Hej {name}\n\nTak, fordi du skrev til os. Din sag har nummer #{number}, og vi svarer så hurtigt, vi kan.\n\nDu kan følge sagen og skrive videre i den her:\n{url}\n\nVenlig hilsen\nStorvify",
  "reply.footer": "\n\n—\nSvar os helst via din sag, så samler vi alt ét sted, og du kan vedhæfte filer:\n{url}\n\nDu kan også svare på denne mail."
}
```

- [ ] **Step 1: Skriv testene** (fake Brevo gemmer de sendte mails):

```ts
it('en ny sag sender en bekræftelse med link til sagen', ...)
  // expect(sent[0].body).toContain(`http://app.test/help/cases/${nr}`); expect(sent[0].replyTo).toBe(replyAddress(token))
it('vores svar har hele teksten og link til sagen, men den gemte besked har ikke footeren', ...)
it('svar på en mail fra en ukendt afsender har intet link', ...)
it('sagen oprettes, selv om bekræftelsen ikke kan sendes', ...)
```

(`APP_URL` i testene: sæt `process.env.APP_URL` eller giv url-basen ind via konstruktøren – vælg det, der passer med hvordan `ENV` mockes i `gifts.test.ts`.)

- [ ] **Step 2:** Kør → FAIL. **Step 3:** Implementér. **Step 4:** Kør → PASS.
- [ ] **Step 5:** Commit: `Api: bekræftelse og svar-mails med link til sagen`

---

### Task 5: Luk og genåbn

**Files:**
- Modify: `support-threads.service.ts` (`update`, `statusWhere`, `send`), `inbound-mail.service.ts`, `cases.test.ts`, `inbound-mail.test.ts`

Regler:
- `PATCH /admin/threads/:id { closed: true }` sætter `closedAt = now()` (og `readAt`, hvis null). `{ closed: false }` sætter `closedAt = null`.
- `statusWhere.new/read/handled` får `isNull(closedAt)`; ny `statusWhere.closed = isNotNull(closedAt)`. Lukkede tæller ikke i `newCount()`.
- En ny besked genåbner: `closedAt = null` i `send()`, i `CasesService.reply` (Task 2) og i `InboundMailService.receive`.

- [ ] **Step 1: Skriv testene:**

```ts
it('en lukket sag vises under Lukket og tæller ikke som ny', ...)
it('kundens svar på mail genåbner en lukket sag', ...)   // i inbound-mail.test.ts
it('vores svar i en lukket sag genåbner den', ...)
```

- [ ] **Step 2:** FAIL. **Step 3:** Implementér. **Step 4:** PASS + `pnpm typecheck`.
- [ ] **Step 5:** Commit: `Api: luk og genåbn sager`

---

### Task 6: App – Hjælp, sagsside og kvittering

**Files:**
- Modify: `packages/api-client/src/client.ts`, `hooks.tsx`
- Create: `apps/app/src/routes/case.tsx`
- Modify: `apps/app/src/routes/help.tsx`, `contact.tsx`, `router.tsx`, `apps/app/src/i18n/da.json`, `en.json`

**Interfaces – Produces (api-client):** `useCases()`, `useCase(number)`, `useCreateCase()` (erstatter `useSendContactRequest` i appen; den gamle hook bliver stående, indtil `/contact` fjernes), `useReplyCase(number)`, `useUploadCaseAttachment(number)`, `useAttachmentUrl()` (mutation, der henter URL og åbner den). Svar og oprettelse invaliderer `queryKeys.cases`.

**UI (daisyUI, samme klasser og afstande som `help.tsx`/`contact.tsx`):**

Hjælp (`/help`) – ny sektion "Dine sager" mellem genvejene og FAQ, kun når der er sager:

```
Dine sager
┌────────────────────────────────────────────────────┐
│ ● Din henvendelse #1042           [ Besvaret ]   › │
│   Betaling · Senest 11. nov.                       │
├────────────────────────────────────────────────────┤
│   Login virker ikke #1037   [ Venter på os ]     › │
│   Mail · Senest 3. nov.                            │
├────────────────────────────────────────────────────┤
│   Din henvendelse #1021           [ Lukket ]     › │
└────────────────────────────────────────────────────┘
```
● = nyt svar (ulæst). Status som `badge`: Venter på os (neutral), Besvaret (primary), Lukket (ghost). Rækkerne følger listestilen fra "Privatliv og vilkår" (border-t, 17px fed titel, `ChevronRightIcon`). Mail-tråde viser emnet; kontakt-tråde viser emnelabel (`contact.topic.*`).

Sagsside (`/help/cases/:number`, i `AppLayout` ligesom `/help`; login-redirect sker allerede via `state.from`):

```
‹ Hjælp
Din henvendelse #1042                         [ Besvaret ]
Betaling · Oprettet 11. nov.

┌ Dig · 11. nov. 14:02 ───────────────────────┐
│ Jeg er blevet trukket to gange …            │
│ 📎 kvittering.pdf · 120 kB                  │
└─────────────────────────────────────────────┘
          ┌ Storvify · 11. nov. 16:30 ──────────────┐
          │ Hej Anna, vi har refunderet …            │
          └──────────────────────────────────────────┘

(lukket: info-boks "Sagen er lukket. Skriver du igen, åbner vi den.")

Skriv et svar
┌─────────────────────────────────────────────┐
│                                             │
└─────────────────────────────────────────────┘
[ 📎 Vedhæft fil ]  kvittering.pdf ✕  (højst 3, 10 MB)
[ ➤ Send svar ]
```
Kundens beskeder i `bg-base-200`, vores i `border border-base-300`, kun tekst (ingen HTML). Filer uploades straks ved valg (spinner pr. fil), og `attachmentIds` sendes med svaret. Fejltekster for type/størrelse fra i18n. 404 → "Sagen findes ikke" med link tilbage til Hjælp.

Kvittering på `/contact` efter afsendelse: titel "Tak, vi har modtaget din henvendelse", tekst "Din sag har nummer #{number}. Vi har sendt en bekræftelse til {email}." og knappen **Se din sag** → `/help/cases/{number}`.

- [ ] **Step 1:** api-client-kald og hooks. `pnpm typecheck`.
- [ ] **Step 2:** `case.tsx`, ruten og i18n (da + en). `pnpm typecheck`.
- [ ] **Step 3:** "Dine sager" på Hjælp og kvitteringen på `/contact`.
- [ ] **Step 4: Verificér i preview** (api, worker og app kører): opret en henvendelse → kvittering med knap → sagen åbner med status "Venter på os"; svar fra admin → prik og "Besvaret" på Hjælp; svar med en PDF fra appen → filen kan åbnes; mobil (375 px) uden vandret scroll. Screenshot som bevis.
- [ ] **Step 5:** `pnpm typecheck && pnpm build`. Commit: `App: sager under Hjælp med tråd, svar og vedhæftninger`

---

### Task 7: Admin, oprydning og docs

**Files:**
- Modify: `apps/admin/src/routes/contact-requests.tsx`, `apps/admin/src/i18n/da.json`, `packages/api-client` (admin: `closed` i update, `attachmentUrl`)
- Modify: `apps/worker/src/retention/retention.processor.ts`
- Modify: `docs/RETENTION.md`, `docs/DOMAIN.md`

**Admin:** knappen **Luk sag** / **Genåbn sag** ved siden af "Markér som besvaret"; filterchip **Lukket**; vedhæftninger under hver besked som links (henter signeret URL ved klik).

**Oprydning:** nyt job `delete-orphan-support-attachments` hver time i `RetentionProcessor` (samme `upsertJobScheduler`-mønster):
1. Slet rækker i `support_attachments` med `message_id is null` og ældre end 24 timer.
2. Slet filer i bucket'en uden en række (`storage.objects` left join `support_attachments` på `storage_path`), ældre end 1 time – dækker cascade ved sletning af bruger/tråd og uploads, hvis række aldrig blev skrevet.

**Docs:**
- `RETENTION.md`: række for `support_attachments` + Storage `support-attachments` (formål, følger tråden, oprydning som ovenfor, bygget: ja); Brevo-rækken nævner bekræftelsesmails og link til sagen.
- `DOMAIN.md`: afsnit "Sager": status (Venter på os / Besvaret / Lukket), en ny besked genåbner, kunden ser ikke feedback-tråde.

- [ ] **Step 1:** Admin-UI. Verificér i preview: luk → sagen flytter til Lukket; kundens svar i appen → tilbage som Ny.
- [ ] **Step 2:** Retention-jobbet. `pnpm --filter @storvify/worker typecheck`.
- [ ] **Step 3:** Docs.
- [ ] **Step 4:** `pnpm typecheck && pnpm build && pnpm test`. Commit: `Admin: luk og genåbn sager, vedhæftninger og oprydning`

---

## Uden for denne plan (bevidst)

- HTML-mails med rigtig knap (i dag er alle mails ren tekst; en knap kræver en mailskabelon).
- Vedhæftninger i "Skriv til os"-formularen, i vores svar fra admin og fra indgående mails (Workeren sender ikke filer videre i dag).
- Bekræftelsesmail på nye mails til support@ (risiko for mail-loops med autosvar).
- Fjernelse af `POST /contact` (næste deploy).
