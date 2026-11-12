# Gavekort efter designet – implementeringsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Gavekortet i appen følger designet "Storvify - Kundedashboard" (sektionerne "Gavekort - kort, email og print", "Gavekort - købsflow", "Gavekort - indløsning" og "Gavebevis - final"): et købsflow i fire trin med levende forhåndsvisning, kvittering, gavekort-komponent med tilstande, Gaver-side med to veje ind, indløsning med kode eller QR, en ny mail til modtageren og et A5-gavebevis med for- og bagside.

**Architecture:** Det eksisterende gavekort (#21) bygges om, ikke forfra. `gift_cards` udvides med `delivery` og `copy_to_buyer`, og `recipient_email` bliver valgfri (print selv). Gyldighed beregnes fra `paid_at` (3 år) i `packages/shared`, uden kolonne. Api'en får et offentligt opslag af en kode (rate-limit pr. IP), så QR-landingssiden kan vise navnene før login. Workeren sender en HTML-mail, en kopi til køberen og en tak-mail til køberen, når gaven indløses. PDF er en print-side (A5), som browseren gemmer som PDF.

**Tech Stack:** NestJS, Drizzle (Postgres/Supabase), BullMQ, Brevo, zod, React + React Router + TanStack Query, daisyUI/Tailwind, qrcode.react, vitest + PGlite.

**Spec:** Ingen separat spec. Kravene er designet i artifactet "Storvify - Kundedashboard" (https://claude.ai/artifact/XDqw7gACJYa8PJD8fq9KAM, artboards `GaveKort`, `GaveEmail`, `GavePrint`, `GaveKoeb1-4`, `GaveKvittering`, `Indlos1-5`, `GavebevisFinal`) og beslutningerne fra samtalen 2026-11-11:

1. Et gavekort kan indløses i **3 år** fra købet.
2. PDF er en **print-side**; "Download PDF" åbner browserens Gem som PDF. Stripe sender fortsat kvitteringen. Teksten "Kvittering og PDF er sendt til …" rettes til, at kvitteringen er sendt.
3. **Ingen relation** ("Hvad er hun for dig?") i købsflowet.

## Global Constraints

- Kommentarer, commits og docs på dansk. UI-tekst kun i `apps/app/src/i18n/{da,en}.json`; mailtekst i `apps/worker/src/mail/i18n/{da,en}.json`.
- Al logik i `apps/api` og `apps/worker`. Ingen nye env-nøgler (`APP_URL`, `WEB_URL`/`appUrl()` og `BREVO_API_KEY` findes).
- Skemaændringer er rene udvidelser: nye kolonner med default, `recipient_email` gøres nullable. Intet fjernes i denne plan.
- `GiftStatus` beholder `scheduled | sent | redeemed` og får `expired`. UI viser `sent` som "Aktiv" (designets ord). Gamle bundles kan stadig parse alt undtagen `expired`.
- Koden er stadig 12 tegn af `GIFT_CODE_ALPHABET` i databasen. Den vises grupperet `XXXX-XXXX-XXXX`; input accepterer små bogstaver, mellemrum og bindestreger.
- Hilsenen er højst **80 tegn** (designet: "Hold den kort, så den står stort"). Gamle gaver med længere hilsen vises uændret.
- Farver og typografi fra designsystemet: plum `#45062A`, creme `#FFF3F0`, rosa `#FCE7E2`, koral `#FF665E`, mint `#18D8B6`, Nunito til display, DM Sans til brødtekst. Brug de eksisterende daisyUI-temaer/klasser (`sv-display`, `sv-muted`, `rounded-box`, `btn-primary`), ikke hårdkodede farver, undtagen på selve gavekortet og print-siden, hvor designets plum-kort er fast.
- Ikoner er inline stroke-SVG i `apps/app/src/components/icons.tsx`, aldrig emoji.
- Tests: én pr. regel, mod adfærd, PGlite som i `apps/api/src/gifts/gifts.test.ts`. Ingen tests for ren markup. Typecheck og build skal være grønne efter hver opgave.
- Bliv på `Tobias`-branchen. Commit efter hver opgave. Aldrig navne, mails eller koder i logs, kun id'er.

## Review Focus

1. **Udløbet gave:** en kode betalt for over 3 år siden kan ikke indløses (410), og landingssiden siger, at den er udløbet i stedet for "ukendt kode". → test i Task 2.
2. **Gætte koder uden login:** det offentlige opslag tæller forkerte koder pr. IP og svarer 429 efter 10 i timen, ligesom det loggede opslag gør pr. bruger. → test i Task 2.
3. **Print selv uden mail:** en gave med `delivery = 'print'` sendes aldrig af workeren, og checkout afviser `delivery = 'email'` uden modtagermail. → tests i Task 2 og Task 3.
4. **Koden skrevet af fra kortet:** `stv7 k2q9-m…` med små bogstaver, mellemrum og bindestreger finder samme gave som den rå kode. → test i Task 1.
5. **Tilbage fra Stripe uden at betale:** køberen lander i trin 4 med sit udkast intakt, ikke i en tom formular. → manuel kontrol i Task 6 (sessionStorage, ingen logik at teste).

---

## Filer

| Fil | Ansvar |
| --- | --- |
| `packages/shared/src/gift.ts` | Schemas, `formatGiftCode`, `GIFT_VALID_YEARS`, `giftExpiresOn`, offentlig preview |
| `packages/db/src/schema/gifts.ts` + `drizzle/0030_gift_delivery.sql` | `delivery`, `copy_to_buyer`, nullable `recipient_email` |
| `apps/api/src/gifts/gifts.service.ts`, `gifts.controller.ts`, `gifts-public.controller.ts` | Checkout, liste, opslag, indløsning, tak-job |
| `apps/api/src/gifts/gifts.test.ts` | Reglerne |
| `apps/worker/src/gifts/gifts.processor.ts`, `gift-mail.ts`, `mail/mail.ts`, `mail/i18n/*` | HTML-mail, kopi, tak-mail |
| `packages/api-client/src/client.ts`, `hooks.tsx`, `query-keys.ts` | Nye kald og hooks |
| `apps/app/src/components/gifts/gift-card.tsx` | Gavekortet (aktiv/indløst, med/uden QR) |
| `apps/app/src/components/gifts/gift-row.tsx` | Rækken i listen med status-mærke |
| `apps/app/src/pages/gifts/gifts.tsx` | Gaver-siden (Indløs 1) |
| `apps/app/src/pages/gifts/gift-buy.tsx` | Købsflowet (Køb 1-4) |
| `apps/app/src/pages/gifts/gift-detail.tsx` | Kvittering og detalje (Køb 5) – erstatter `gift-certificate.tsx` |
| `apps/app/src/pages/gifts/gift-print.tsx` | A5 for- og bagside til print |
| `apps/app/src/pages/gifts/gift-code.tsx` | Skriv kode (Indløs 2) |
| `apps/app/src/pages/gifts/gift-redeem.tsx` | QR-landing, indløsning og "Gaven er din" (Indløs 3 og 5) |
| `apps/app/src/pages/auth/signup.tsx` | Gaven over formularen (Indløs 4) |
| `apps/app/src/router.tsx` | Ruter |
| `apps/web/app/indlos/route.ts`, `apps/web/app/redeem/route.ts` | Korte adresser til indløsning |
| `docs/DOMAIN.md`, `docs/RETENTION.md` | Reglerne |

## Ruter i appen

| Rute | Side | Layout |
| --- | --- | --- |
| `/gifts` | Gaver | AppLayout |
| `/gifts/new` | Købsflow, `?step=1..4` | AppLayout |
| `/gifts/redeem` | Skriv kode | AppLayout |
| `/gifts/:id` | Kvittering (`?paid=1`) / detalje | AppLayout |
| `/gifts/:id/print` | A5 print | uden layout |
| `/gift/:code` | QR-landing, indløs, "Gaven er din" | offentlig |

`/gifts/redeem` og `/gifts/new` skal stå før `/gifts/:id` i routeren.

---

## Fase 1 – Data og api

### Task 1: Delte typer, kodeformat og gyldighed

**Files:**
- Modify: `packages/shared/src/gift.ts`
- Test: `packages/shared/src/gift.test.ts` (opret; tjek at `packages/shared` har vitest – ellers læg testen i `apps/api/src/gifts/gifts.test.ts`)

**Interfaces:**
- Produces:
  - `GiftCodeSchema` – fjerner `[\s-]` før `toUpperCase` og regex.
  - `formatGiftCode(code: string): string` – grupper på 4 adskilt af `-`.
  - `GIFT_VALID_YEARS = 3`, `giftExpiresOn(paidAt: Date): string` (dansk dato `YYYY-MM-DD`, = `giftToday(paidAt)` + 3 år).
  - `GIFT_MESSAGE_MAX = 80`.
  - `GiftDeliverySchema = z.enum(['email', 'print'])`.
  - `CreateGiftSchema` = `{ recipientName, fromName, message (max 80, nullable), delivery, recipientEmail: email | null, deliverOn, copyToBuyer: boolean }` med `.superRefine`: `delivery === 'email'` kræver `recipientEmail` (issue på stien `recipientEmail`).
  - `GiftStatusSchema = z.enum(['scheduled', 'sent', 'redeemed', 'expired'])`.
  - `GiftSchema` + `delivery`, `copyToBuyer`, `recipientEmail: string | null`, `expiresOn: string`, `paidAt: string`, `sentAt: string | null`, `redeemedAt: string | null` (ISO).
  - `GIFT_SEND_HOUR = 8`, `isGiftSendTime(now = new Date()): boolean` – sand fra kl. 8 dansk tid (`Intl.DateTimeFormat` med `hour: 'numeric', hourCycle: 'h23', timeZone: 'Europe/Copenhagen'`).
  - `PublicGiftSchema = { recipientName, fromName, message, state: z.enum(['open', 'redeemed', 'expired']), expiresOn }`.
  - `GiftPreviewSchema` + `expiresOn`, og `redeemed` får værdien `'expired'` ved siden af `'no' | 'byYou' | 'byOther'`.

- [ ] **Step 1: Skriv tests**

```ts
it('læser en kode skrevet af fra kortet', () => {
  expect(GiftCodeSchema.parse(' abcd-efgh 2345 ')).toBe('ABCDEFGH2345');
});
it('viser koden i grupper af fire', () => {
  expect(formatGiftCode('ABCDEFGH2345')).toBe('ABCD-EFGH-2345');
});
it('udløber tre år efter betalingen, regnet i dansk tid', () => {
  expect(giftExpiresOn(new Date('2026-12-31T23:30:00Z'))).toBe('2030-01-01');
});
it('sender gavemails fra kl. 8 dansk tid', () => {
  expect(isGiftSendTime(new Date('2026-12-24T06:59:00Z'))).toBe(false); // 07:59 i København
  expect(isGiftSendTime(new Date('2026-12-24T07:00:00Z'))).toBe(true);
});
it('kræver modtagerens mail, når gaven sendes på mail', () => {
  const base = { recipientName: 'Karen', fromName: 'Mette', message: null, deliverOn: '2026-12-24', copyToBuyer: false };
  expect(CreateGiftSchema.safeParse({ ...base, delivery: 'email', recipientEmail: null }).success).toBe(false);
  expect(CreateGiftSchema.safeParse({ ...base, delivery: 'print', recipientEmail: null }).success).toBe(true);
});
```

- [ ] **Step 2:** Kør testen, se den fejle.
- [ ] **Step 3:** Implementér ændringerne ovenfor i `gift.ts`.
- [ ] **Step 4:** Kør testen grøn; `pnpm typecheck` viser nu fejl i api/app/worker – det er forventet og rettes i de næste opgaver. Ret kun det, der skal til for at bygge (fx `message` i `gifts.tsx` begrænses til 80).
- [ ] **Step 5:** Commit `Gavekort: koden læses uanset format, gyldig i 3 år, levering på mail eller print`.

### Task 2: Skema, checkout, opslag og indløsning

**Files:**
- Modify: `packages/db/src/schema/gifts.ts`; generér `packages/db/drizzle/0030_gift_delivery.sql` med `pnpm --filter @storvify/db generate`
- Modify: `apps/api/src/gifts/gifts.service.ts`, `gifts.controller.ts`, `gifts.module.ts`
- Create: `apps/api/src/gifts/gifts-public.controller.ts`
- Test: `apps/api/src/gifts/gifts.test.ts`

**Interfaces:**
- Consumes: Task 1.
- Produces:
  - Kolonner: `delivery text not null default 'email'` (check `in ('email','print')`), `copy_to_buyer boolean not null default false`, `recipient_email` nullable. Indekset `gift_cards_unsent_idx` får også `delivery = 'email'` i sin `where`.
  - `GiftsService.checkout(userId, input, buyerEmail: string): Promise<Checkout>` – opretter id'et selv (`randomUUID()`) før Stripe, `success_url = ${APP_URL}/gifts/${id}?paid=1`, `cancel_url = ${APP_URL}/gifts/new?step=4`, `customer_email = buyerEmail`. `buyerEmail` kommer fra JWT'en (se hvordan `AuthGuard`/`UserId` får brugeren; tilføj en `UserEmail`-decorator ved siden af `UserId`, hvis den ikke findes).
  - `GiftsService.list` – status: `redeemedAt` → `redeemed`; ellers udløbet → `expired`; ellers `delivery === 'print' || sentAt` → `sent`; ellers `scheduled`.
  - `GiftsService.publicPreview(ip: string, code: string): Promise<PublicGift>` – samme miss-tæller som i dag, med nøglen `ip:${ip}`.
  - `GiftsService.redeem` – kaster `GoneException` for en udløbet gave (før opdateringen), og lægger efter en ny indløsning jobbet `{ name: 'gift-redeemed', data: { giftId } }` på `QUEUES.gifts`.
  - `GiftsPublicController` på `gifts/public`, uden `AuthGuard`: `GET :code` → `publicPreview(clientIp(req), code)`. `clientIp(req)` = første værdi i `x-forwarded-for`, ellers `req.socket.remoteAddress`, ellers `'unknown'` (lille funktion i samme fil).

- [ ] **Step 1: Skriv tests** (i den eksisterende fil; udvid `gift()`-hjælperen med `paidAt` og `delivery`, og giv `GiftsService` en fake kø `{ add: vi.fn() }`)

```ts
it('kan ikke indløse en gave betalt for mere end tre år siden', async () => {
  await gift({ paidAt: new Date('2022-01-01T12:00:00Z') });
  await expect(gifts.redeem(RECIPIENT, 'PAIDCODE2345')).rejects.toThrow(GoneException);
});
it('viser en gave uden login og siger, når den er indløst', async () => {
  await gift();
  expect((await gifts.publicPreview('1.2.3.4', 'PAIDCODE2345')).state).toBe('open');
  await gifts.redeem(RECIPIENT, 'PAIDCODE2345');
  expect((await gifts.publicPreview('1.2.3.4', 'PAIDCODE2345')).state).toBe('redeemed');
});
it('stopper gæt uden login efter 10 forkerte koder fra samme IP', async () => {
  for (let i = 0; i < 10; i++) await expect(gifts.publicPreview('9.9.9.9', 'WRONGCODE234')).rejects.toThrow(NotFoundException);
  await expect(gifts.publicPreview('9.9.9.9', 'WRONGCODE234')).rejects.toThrow(/Too many/);
});
it('viser en print-gave som aktiv, så snart den er betalt', async () => {
  await gift({ delivery: 'print', recipientEmail: null });
  expect((await gifts.list(BUYER)).gifts[0].status).toBe('sent');
});
it('beder workeren takke køberen, når gaven indløses første gang', async () => {
  await gift();
  await gifts.redeem(RECIPIENT, 'PAIDCODE2345');
  await gifts.redeem(RECIPIENT, 'PAIDCODE2345');
  expect(queue.add).toHaveBeenCalledTimes(1);
});
```

- [ ] **Step 2:** Kør `pnpm --filter @storvify/api test gifts` – nye tests fejler.
- [ ] **Step 3:** Skema + `generate`; tjek at SQL'en kun tilføjer/løsner (ingen drop). Implementér service og controllere. Registrér kø'en i `GiftsModule` (`BullModule.registerQueue({ name: QUEUES.gifts })`, som i `books.module.ts`).
- [ ] **Step 4:** Tests grønne, `pnpm typecheck` grøn for api.
- [ ] **Step 5:** Commit `Api: gavekort kan printes selv, udløber efter 3 år og kan ses uden login`.

### Task 3: Workerens mails

**Files:**
- Modify: `apps/worker/src/mail/mail.ts` (valgfri `html` → Brevos `htmlContent`)
- Create: `apps/worker/src/gifts/gift-mail.ts`
- Modify: `apps/worker/src/gifts/gifts.processor.ts`, `apps/worker/src/mail/i18n/{da,en}.json`
- Test: `apps/worker/src/gifts/gift-mail.test.ts` (hvis worker har vitest; ellers spring testen over og skriv det i commit-beskeden)

**Interfaces:**
- Consumes: kolonnerne fra Task 2; job `gift-redeemed` `{ giftId }`.
- Produces:
  - `giftMail(gift, appUrl: string): { subject: string; text: string; html: string }` – designet `GaveEmail`: plum-top med "Storvify", "En gave til dig", overskrift `{recipient}, du har fået en historie i gave`, linjen `{from} giver dig en bog om dit liv. Du fortæller, vi skriver, og familien kan bevare den.`, hilsenen (hvis der er en) i et plum-kort med "Til / Fra / kode", knappen "Indløs din gave" → `${appUrl}/gift/${code}`, fallback "Virker knappen ikke? Gå til storvify.com/indlos og skriv koden {kode}.", "Sådan virker det" (Fortæl / Saml / Del videre), footer. Kun inline styles og tabeller (mailklienter). Alle værdier HTML-escapes.
  - `giftCopyMail` (kopi til køberen: samme mail, emnet foranstillet "Kopi: ").
  - `giftThanksMail(gift)` – til køberen: `{recipient} har indløst din gave` / kort tekst + link til `/gifts/${id}`.
  - Processoren: `process(job)` skelner på `job.name`. `send-due-gifts` gør intet før `isGiftSendTime()`, tager kun `delivery = 'email'`, sender `giftMail`, og hvis `copyToBuyer` også kopien til køberens mail (hentes som i `book-mail.ts` med `auth.admin.getUserById`). `gift-redeemed` sender `giftThanksMail` til køberen, hvis `purchaserId` stadig findes.

- [ ] **Step 1: Skriv tests**

```ts
it('escaper hilsenen i HTML-mailen', () => {
  const { html } = giftMail({ ...GIFT, message: '<b>hej</b>' }, 'https://my.storvify.com');
  expect(html).not.toContain('<b>hej</b>');
  expect(html).toContain('&lt;b&gt;hej&lt;/b&gt;');
});
it('linker til indløsning med koden', () => {
  expect(giftMail(GIFT, 'https://my.storvify.com').html).toContain('https://my.storvify.com/gift/ABCDEFGH2345');
});
```

- [ ] **Step 2:** Kør testen, se den fejle.
- [ ] **Step 3:** Implementér. Tekst-udgaven beholdes som `textContent` ved siden af HTML.
- [ ] **Step 4:** Tests og `pnpm typecheck` grønne.
- [ ] **Step 5:** Commit `Worker: gavemail i designet, kopi til køberen og tak, når gaven indløses`.

### Task 4: Api-klient

**Files:** `packages/api-client/src/client.ts`, `hooks.tsx`, `query-keys.ts`

**Interfaces:**
- Produces: `api.gifts.publicPreview(code): Promise<PublicGift>`; `usePublicGift(code: string | null)` (ingen retry på 404/410/429, `enabled: !!code`); `useGifts({ pollUntilPaid?: string })` – med `refetchInterval: 2000`, så længe gaven med det id ikke findes i listen (højst 30 forsøg). `useRedeemGift` invaliderer også `queryKeys.gifts.all`.

- [ ] **Step 1:** Implementér; `pnpm typecheck`.
- [ ] **Step 2:** Commit `Api-klient: offentligt opslag af gavekort og venten på betalingen`.

## Fase 2 – Kortet og Gaver-siden

### Task 5: Gavekort-komponent og Gaver-siden

**Files:**
- Create: `apps/app/src/components/gifts/gift-card.tsx`, `apps/app/src/components/gifts/gift-row.tsx`
- Modify: `apps/app/src/pages/gifts/gifts.tsx` (formularen flyttes ud i Task 6), `apps/app/src/components/icons.tsx` (QR-, tjek-, info-, download-ikon hvis de mangler), i18n

**Interfaces:**
- Produces:
  - `GiftCard({ recipientName, message, fromName, code, state, qr, size }: { recipientName: string; message: string | null; fromName: string; code: string | null; state: 'active' | 'redeemed'; qr?: string; size?: 'sm' | 'md' | 'lg' })` – designet `GaveKort`: plum-kort, aspect 16:10, bølgelinjer (to stier, `#FCE7E2` og `#FF665E`, opacity .55), logo i lys udgave, mærket "Gavebevis" (koral) eller "Indløst" (lys/dæmpet), "Til {navn}", hilsenen i Nunito, "Fra {navn}", koden i monospace via `formatGiftCode`. Uden hilsen vises `gifts.defaultMessage` ("Din historie fortjener at leve videre."). `code: null` viser `XXXX-XXXX-XXXX` som pladsholder (forhåndsvisning før køb). `qr` = URL'en, der tegnes i et lyst felt nederst til højre.
  - `GiftRow({ gift }: { gift: Gift })` – "Til {navn}", undertekst efter status (`Sendes {dato}` / `Sendt {dato}` / `Printet` / `Indløst {dato}` / `Udløb {dato}`), mærke `Planlagt | Aktiv | Indløst | Udløbet`, hele rækken et link til `/gifts/${id}`.
  - Gaver-siden (designet `Indlos1`): overskrift "Gaver"; kort "Har du fået et gavekort?" / "Skriv koden fra kortet, eller scan QR-koden." / knap "Indløs gavekort" → `/gifts/redeem`; kort "Giv en historie i gave" / "Lad mor, far eller bedsteforældrene fortælle." / knap "Giv en bog" → `/gifts/new`; sektion "Gavekort du har givet" med `GiftRow`, tom tilstand `gifts.none`. Desktop: de to kort side om side; mobil: stablet.

- [ ] **Step 1:** Byg komponenterne og siden. Ingen tests (markup).
- [ ] **Step 2:** `pnpm --filter @storvify/app build` grøn. Start appen (`preview_start`), åbn `/gifts` på 1440 og 390 bredde, og sammenlign med artboards `GaveKort` og `Indlos1`.
- [ ] **Step 3:** Commit `App: gavekortet som komponent og Gaver-siden med to veje ind`.

## Fase 3 – Købsflowet

### Task 6: Købsflow i fire trin

**Files:**
- Create: `apps/app/src/pages/gifts/gift-buy.tsx`
- Modify: `apps/app/src/router.tsx`, i18n
- Remove: `GiftForm` fra `gifts.tsx` (allerede ude efter Task 5)

**Interfaces:**
- Consumes: `CreateGiftSchema`, `GIFT_MESSAGE_MAX`, `GiftCard`, `useGiftCheckout`, `useGifts` (pris).
- Produces: `GiftBuy()` på `/gifts/new`. Trinnet står i `?step=1..4`, så tilbage-knappen virker. Udkastet ligger i `sessionStorage` under `sv_gift_draft` (try/catch som i `pending-gift.ts`), så det overlever turen til Stripe og tilbage.
  - Øverst: trinviser `Gaven · Hilsen · Levering · Betaling` (`<ol aria-label>`; færdige trin med flueben).
  - Højre kolonne (desktop) / under formularen (mobil): "Sådan ser gavekortet ud" med `GiftCard` (koden som pladsholder), "En bog og lydbog i gave", prisen, "Kan indløses i 3 år fra købsdatoen."
  - **Trin 1 – Gaven:** "Giv en historie i gave" / lead; "Hvem er gaven til?" (hint "Navnet står på gavekortet."); "Gaven indeholder" med fire punkter fra designet; "Fortsæt".
  - **Trin 2 – Hilsen:** "Skriv en hilsen" / "Hilsenen står på gavekortet. Hold den kort, så den står stort."; tekstfelt med tæller `{n} / 80` og "Højst 80 tegn."; tre forslag som knapper, der udfylder feltet; "Fra" (hint "Står nederst på kortet.", default profilens navn); "Tilbage" / "Fortsæt".
  - **Trin 3 – Levering:** "Hvordan skal gaven gives?" / "Du får altid en PDF, så du også kan printe den."; to radiokort "Send på email" / "Print selv" med deres tekster; ved email: "{navn}s email" og "Hvornår skal den sendes?" (dato, min i dag, max +365, hint "Sendes kl. 8.00. Vælg i dag, hvis den skal afsted med det samme." – sandt efter Task 1/3's `isGiftSendTime`); checkbox "Send også en kopi til mig".
  - **Trin 4 – Tjek og betal:** "Tjek og betal" / "Se om det hele er rigtigt, før du betaler."; rækker Til / Hilsen / Levering, hver med "Ret" → det trin; "Din email" (læses fra sessionen, ikke redigerbar) med "Vi sender kvitteringen hertil."; "I alt {pris}"; "Tilbage" / "Betal {pris}" → checkout. Ingen MobilePay/kort-vælger: Stripe Checkout viser betalingsmetoderne.
  - Validering pr. trin med de eksisterende `field`-mønstre fra den gamle formular (fejl under feltet, fokus på første fejl).

- [ ] **Step 1:** Byg siden.
- [ ] **Step 2:** Build grøn. I browseren: gå alle fire trin igennem på 1440 og 390, prøv at fortsætte med tomme felter, og tjek at forhåndsvisningen følger med.
- [ ] **Step 3:** Commit `App: køb af gavekort i fire trin med forhåndsvisning`.

### Task 7: Kvittering og detalje

**Files:**
- Create: `apps/app/src/pages/gifts/gift-detail.tsx`
- Delete: `apps/app/src/pages/gifts/gift-certificate.tsx`
- Modify: `apps/app/src/router.tsx` (`/gifts/:id` flyttes ind i AppLayout), i18n

**Interfaces:**
- Consumes: `useGifts({ pollUntilPaid })`, `GiftCard`, `formatGiftCode`.
- Produces: `GiftDetail()` på `/gifts/:id`.
  - `?paid=1` og gaven findes ikke endnu: spinner + "Vi venter på betalingen …"; efter 30 forsøg: "Betalingen er ikke kommet igennem endnu. Du får en mail fra Stripe, når den er." + link til `/gifts`.
  - Ellers (designet `GaveKvittering`): flueben-cirkel, overskrift "Gaven er klar" (ved `paid=1`) eller "Til {navn}" (senere besøg), tekst efter levering: email → "Vi sender gavekortet til {navn} d. {dato}." / print → "Gavekortet er klar til at blive printet."; altid "Kvitteringen er sendt til {din mail}." kun ved `paid=1`; stort `GiftCard` med QR; knapper "Download PDF" (→ `/gifts/${id}/print`) og "Se dine gavekort" (→ `/gifts`); info-boks "{navn} kan scanne QR-koden eller skrive koden {kode} på storvify.com/indlos."; status-linjen fra `GiftRow`.
  - Fjern `?paid=1`-banneret fra `gifts.tsx` og nøglerne `gifts.paidTitle/paidText`, hvis intet andet bruger dem.

- [ ] **Step 1:** Byg siden.
- [ ] **Step 2:** Build grøn; åbn en betalt gave i browseren (seed eller testkøb i Stripe testmode) med og uden `?paid=1`.
- [ ] **Step 3:** Commit `App: kvittering og side for hvert gavekort`.

## Fase 4 – PDF

### Task 8: A5-gavebevis til print

**Files:**
- Create: `apps/app/src/pages/gifts/gift-print.tsx`
- Modify: `apps/app/src/router.tsx` (`/gifts/:id/print` uden layout, bag `RequireProfile`), `apps/app/src/index.css` (kun `@page`-reglen, hvis den ikke kan ligge i komponenten)

**Interfaces:**
- Consumes: `useGifts`, `GiftCard`, `giftExpiresOn`/`expiresOn`, `formatGiftCode`, `QRCodeSVG`.
- Produces: `GiftPrint()` – designet `GavebevisFinal` og `GavePrint`: to A5-sider (`@page { size: A5; margin: 0 }`, `break-after: page` mellem dem). **Forside:** plum-flade med `GiftCard`-indholdet i fuld størrelse (Til, hilsen, Fra), uden kode. **Bagside:** "Sådan indløser du gaven" med 1 "Scan QR-koden med telefonen", 2 "Opret en konto", 3 "Begynd at fortælle"; QR til `${origin}/gift/${code}`; "Eller skriv koden på storvify.com/indlos"; koden; logo; "Gyldig til {dato}". På skærmen: en værktøjslinje (skjult ved print) med "Tilbage" og "Gem som PDF" (`window.print()`), og en kort hjælpetekst "Vælg 'Gem som PDF' som printer.". Siden kalder ikke selv `print()`.

- [ ] **Step 1:** Byg siden.
- [ ] **Step 2:** Build grøn; åbn den i browseren og tjek print-forhåndsvisningen (to sider, A5).
- [ ] **Step 3:** Commit `App: gavebevis i A5 med for- og bagside til print`.

## Fase 5 – Indløsning

### Task 9: Skriv koden

**Files:** Create `apps/app/src/pages/gifts/gift-code.tsx`; modify router, i18n

**Interfaces:**
- Produces: `GiftCode()` på `/gifts/redeem` (designet `Indlos2`): tilbage til "Gaver"; "Indløs gavekort" / "Koden står nederst på gavekortet."; et `GiftCard` i aktiv tilstand med pladsholdere som illustration; felt "Gavekode" (`autoCapitalize="characters"`, `autoComplete="off"`, `spellCheck={false}`, hint "Store og små bogstaver er lige gode."); knap "Indløs og begynd". Ugyldigt format (`GiftCodeSchema` fejler) → fejl under feltet. Gyldigt → `navigate('/gift/' + parsed)`. Ingen "Scan QR-kode"-knap: telefonens kamera åbner QR-linket direkte, og en scanner i browseren er ikke bestilt.

- [ ] **Step 1:** Byg; build grøn; prøv `abcd-efgh-2345` i browseren.
- [ ] **Step 2:** Commit `App: skriv koden fra gavekortet`.

### Task 10: QR-landing, indløsning og "Gaven er din"

**Files:** Modify `apps/app/src/pages/gifts/gift-redeem.tsx`, `apps/app/src/pages/auth/signup.tsx`, `apps/app/src/lib/pending-gift.ts` (uændret API), i18n

**Interfaces:**
- Consumes: `usePublicGift`, `useGiftPreview`, `useRedeemGift`, `GiftCard`, `setPendingGift`/`getPendingGift`.
- Produces:
  - `/gift/:code` **uden login** (designet `Indlos3`): topbar med logo og "Log ind"; "En gave til dig"; "{navn}, du har fået en historie i gave"; `GiftCard`; "{fra} giver dig en bog om dit liv. Du fortæller, vi skriver, og familien kan bevare den."; tre trin Fortæl / Saml / Del videre (mint-ikon på det første); knap "Indløs og begynd" → gemmer koden (`setPendingGift`) og går til `/signup`; "Har du allerede en konto? Log ind" → `/login` med `state.from = /gift/:code`. Tilstande fra `PublicGift.state` og fejl: ukendt (404), for mange forsøg (429), indløst, udløbet ("Gavekortet udløb d. {dato}") – hver med en kort tekst og link til forsiden/Hjælp.
  - `/gift/:code` **med login**: samme opsætning, men knappen indløser direkte (`useRedeemGift`). `byOther` / `expired` / fejl som i dag, med nye tekster.
  - **"Gaven er din"** (designet `Indlos5`), vist efter indløsning og ved `byYou`: "Gaven er din, {navn}"; "Vi har sagt tak til {fra}. Nu kan du begynde, når det passer dig."; `GiftCard` i tilstanden `redeemed`; knapper "Begynd din historie" → `/books/create` og "Gå til dit bibliotek" → `/`. Designets "Første spørgsmål"-kort udelades: spørgsmålet findes først, når bogen er sat op.
  - **Signup med gave** (designet `Indlos4`): når `getPendingGift()` har en kode, viser signup over formularen en lille boks "Gave fra {fra} · {kode} · Gyldig" (fra `usePublicGift`) og overskriften "Opret din konto" / "Så gemmer vi gaven og din historie et trygt sted.". Selve formularen (mail + adgangskode) er uændret; designets magic link er ikke en del af denne plan.

- [ ] **Step 1:** Byg; build grøn.
- [ ] **Step 2:** I browseren: åbn `/gift/{kode}` logget ud → signup viser gaven → efter profil lander man på `/gift/{kode}` og kan indløse → "Gaven er din". Prøv også en forkert kode og en indløst kode.
- [ ] **Step 3:** Commit `App: landingsside fra QR-koden, signup med gaven og "Gaven er din"`.

## Fase 6 – Indgange og docs

### Task 11: Korte adresser, Hjælp og docs

**Files:**
- Create: `apps/web/app/indlos/route.ts`, `apps/web/app/redeem/route.ts` (307 → `${appUrl()}/gifts/redeem`, som `g/[code]/route.ts`)
- Modify: `apps/app/src/pages/support/help.tsx` (link "Jeg har fået et gavebevis" → `/gifts/redeem`), i18n
- Modify: `docs/DOMAIN.md` ("Gavekort": levering mail/print, kopi til køber, tak-mail, 3 års gyldighed, statusser, hilsen 80 tegn, offentligt opslag pr. IP, print-side som PDF), `docs/RETENTION.md` (`gift_cards.recipient_email` kan være tom; tak-mail og kopi bruger køberens login-mail; ingen nye tredjeparter)

- [ ] **Step 1:** Implementér og opdatér docs.
- [ ] **Step 2:** `pnpm typecheck` og `pnpm build` grønne for hele repoet; `pnpm test` grøn.
- [ ] **Step 3:** Commit `Gavekort: storvify.com/indlos, link fra Hjælp og opdaterede regler`.

---

## Ude af scope (bevidst)

Magic link ved signup, QR-scanner i browseren, MobilePay-vælger i appen (Stripe viser den), relation til modtageren, server-genereret PDF og PDF på mail, NFC-kort (#25), "Første spørgsmål" på "Gaven er din".
