# Betaling i mobilappen: plan

> **For den, der bygger (også Claude):** brug `superpowers:executing-plans` og
> tag én opgave ad gangen. Trinene har flueben (`- [ ]`). **Claude committer
> aldrig** (PROJECT.md): hver opgave slutter med et stop, hvor Marc committer.
> Arbejd på `develop`, ingen worktrees.

**Mål:** Man køber sin bog inde i mobilappen med MobilePay, kort, Google Pay og
(når Apple har svaret) Apple Pay, i et ark i bunden, uden at forlade appen til
web.

**Løsning:** Appen får sin egen betalingsskærm. "Betal" åbner Stripes ark
(PaymentSheet), som api'en laver en PaymentIntent til. Webhooken er stadig
eneste sandhed for betaling. Før arket viser appen den besked, Apple og Google
kræver, og bagefter melder workeren salget til butikken.

**Teknik:** `@stripe/stripe-react-native` 0.81.0 (den version Expo 58 er låst
til), `expo-iap` 6.8.0 (kun Android), et lille lokalt Expo-modul i Swift (kun
iOS), NestJS, Drizzle, BullMQ.

**Løser:** Storvify/storvify#39 (beslutningen om køb i mobilappen).

---

## 1. Beslutninger

| Emne | Valg | Hvorfor |
|---|---|---|
| Betaling i appen | Stripes ark, ikke Apples og Googles egen betaling | MobilePay, 10 % i stedet for 15 %, og gavekort kan dække en del af prisen |
| Link til web | Nej | Besluttet af Marc 22. dec. 2026 |
| Lande | Appen udgives kun i Danmark først | Apples regler gælder EU, og MobilePay i Stripe gælder kun Danmark og Finland |
| Web | Uændret | Webbens betaling virker allerede |
| Gavekøb i appen | Ikke med | Appen har intet gavekøb i dag. Et digitalt gavekort i appen følger samme regler og kan bygges oven på denne plan |
| Abonnement | Ikke med | MobilePay i Stripe kan ikke gentagne betalinger |
| Apple Pay | Først når Apple har svaret (opgave 9) | Apples sider siger ikke, om det må bruges til digitale varer her |

### Hvad det koster

| | Butikken | Stripe |
|---|---|---|
| iPhone | 10 % med Small Business Program, ellers 20 % | Stripes gebyr pr. betaling |
| Android | 10 % af den første million USD om året | Stripes gebyr pr. betaling |

Dertil kommer Stripes månedlige MobilePay-gebyr for danske forretninger. I
sørger selv for moms, refusion og kundeservice.

## 2. Sådan bliver købet

1. Smagsprøven: brugeren vælger stemme og trykker "Køb bogen" (som nu).
2. **Ny skærm i appen:** længde, gavekort, pris med moms og teksten om
   fortrydelsesret. Samme indhold og tekster som webbens `buy.tsx`.
3. Dækker gavekortet det hele, er bogen betalt med det samme. Trin 4-6 springes
   over, og intet meldes til butikken.
4. "Betal 249 kr." viser først butikkens besked: Apples ark om, at man handler
   med Storvify, eller Googles tilsvarende. Siger brugeren nej, sker der intet.
5. Stripes ark kommer op. Ved MobilePay skifter telefonen til MobilePay og
   tilbage igen.
6. Appen går til overblikket med takken, som venter på webhooken (findes).
7. Workeren melder salget til Google (inden 24 timer) eller Apple.

### Når noget går galt

| Situation | Det sker |
|---|---|
| Brugeren lukker arket | Tilbage på betalingsskærmen. Intet er trukket |
| Kortet afvises | Stripes ark viser fejlen, og brugeren prøver igen i samme ark |
| Appen lukkes midt i MobilePay | Webhooken markerer bogen betalt. Smagsprøven viser ventetiden (`paymentPending`) |
| Købet opgives med gavekort slået til | Kreditten frigives efter 31 minutter, næste gang smagsprøven eller et køb åbnes |
| To køb af samme bog | Det gamle annulleres, før det nye laves. Er det gamle betalt, svarer api'en 409 |
| iPhone med ældre iOS end 26.2 | Knappen er erstattet af en tekst om at opdatere. Teksten må ikke henvise til web |
| Butikken svarer ikke på meldingen | Workeren prøver igen hvert 10. minut. Bogen er betalt uanset |

## 3. Regler, der gælder alle opgaver

- Webhooken er eneste sandhed for betaling. Appens svar fra arket må aldrig
  markere en bog betalt.
- Al tekst ligger i `packages/shared/src/i18n/app.{da,en}.json`. Genbrug
  `buy.*`; nye nøgler hedder `mobile.buy.*`.
- Kun offentlige nøgler i mobilappen. `STRIPE_PUBLISHABLE_KEY` er offentlig.
- En ny env-nøgle tilføjes i samme ændring som koden, der bruger den.
- Databasen udvides kun. Intet fjernes i denne plan.
- Beløb er i øre, inkl. 25 % moms. Momsen er `Math.round(amount / 5)`, som på web.
- Appen må ikke nævne, at man kan købe på web.

## 4. Afklaringer, før appen kan udgives

De blokerer ikke opgave 1-6. Start dem først, for svartiden kender vi ikke.

- [ ] **A. Apple, vilkår (Marc, kontohaver;** aftalen og Paid Apps er accepteret
  og programmet søgt 22. dec. 2026, bank og skat mangler**):** accepter den nyeste Developer
  Program License Agreement. Tilmeld
  [Small Business Program](https://developer.apple.com/app-store/small-business-program/);
  satsen gælder fra 15 dage efter udgangen af den regnskabsmåned, hvor I
  godkendes.
- [x] **B. Apple, tilladelse** (slået til 22. dec. 2026 under Identifiers, uden
  ansøgning)**:** bed om "StoreKit External Purchases or Offers
  Entitlement" (`com.apple.developer.storekit.custom-purchase-link.allowed-regions`)
  via [Apples EU-side](https://developer.apple.com/support/payment-options-on-the-app-store-in-the-eu/).
  I binder jer til valget i alle EU-lande i 12 måneder.
- [ ] **C. Apple, spørgsmål.** Send samlet:
  1. Må Apple Pay bruges i arket til digitalt indhold, når vi sælger med
     alternativ betaling i EU?
  2. Et salg på iOS 26.2-27.1 har ingen `IN_APP`-kvittering (Apples
     dokumentation kræver iOS 27.2 i EU). Hvordan skal det rapporteres?
  3. Hvad kan vi gøre for kunder på ældre iOS end 26.2? Siden siger "contact us".
  4. Beregnes de 10 % af prisen med eller uden moms?
- [ ] **D. Google (Marc):** [tilmeld alternativ betaling i EØS](https://support.google.com/googleplay/android-developer/answer/12348241)
  (uden brugervalg). Kræver en registreret virksomhed, så brug en
  organisationskonto. D-U-N-S-nummeret kan tage op til 30 dage.
- [ ] **E. Stripe:** slå MobilePay til i både test og live. Slå metoder fra,
  I ikke vil vise, fx Link og Klarna. De styrer også webbens betaling.
- [ ] **F. Stripe-nøglen:** `STRIPE_SECRET_KEY` har kun "PaymentIntents:
  Read". Giv den **Write** i test og live, før opgave 3 udrulles.
- [ ] **G. Stripe-webhooken:** tilføj `payment_intent.succeeded` og
  `payment_intent.canceled` i test og live.
- [ ] **H. Alder:** Apple kræver forældrespærring ved alternativ betaling for
  13-17-årige. Besluttet af Marc 22. dec. 2026: ingen 18-årsgrænse, og
  `MIN_AGE` er 15. Mangler: en jurist tjekker de 15 år og køb under 18,
  forældrespærringen bygges, og aldersgrænsen sættes i App Store Connect.
- [ ] **I. Jura:** teksten om fortrydelsesret er ikke juridisk tjekket
  (`docs/DOMAIN.md`). Den genbruges i appen, så få den tjekket én gang for begge.

Stripes README siger, at digitale varer skal sælges med butikkens egen betaling.
Det er den generelle regel. Undtagelsen for EU står hos Apple og Google. Nævn
Stripe som betalingsudbyder i Apples "Review notes", som Apple kræver.

**Hvad der er prøvet:** koden i opgave 2-7 er kørt i en kopi af repoet den 22.
dec. 2026, undtagen de steder, der kun er beskrevet med ord (opgave 4 trin 3 og
opgave 6 trin 5). Api, worker og mobil typetjekker, og testene her i planen består. De
tre Apple-kald typetjekker mod iOS 26.5. Intet er prøvet på en telefon, mod
Stripe, Apple eller Google, og native builds er ikke lavet.

## 5. Filer

| Fil | Ansvar |
|---|---|
| `packages/shared/src/store.ts` (ny) | Butikkerne og appens køb: skemaer |
| `packages/db/src/schema/orders.ts` | `stripe_payment_intent_id`, `store`, `store_token` |
| `packages/db/src/schema/store-reports.ts` (ny) | Det, der skal meldes til butikkerne |
| `apps/api/src/sample/sample.service.ts` | `openOrder` (fælles), `pay` (appen), webhooken |
| `apps/api/src/sample/payment-intents.ts` (ny) | Annullerer opgivne betalinger |
| `apps/api/src/store-reports/store-reports.ts` (ny) | Lægger salg og refusioner til melding |
| `apps/api/src/refunds/refunds.service.ts` | Refusion af et køb fra appen |
| `apps/worker/src/store-reports/` (ny) | Sender til Google og Apple |
| `apps/mobile/src/features/buy/` (ny) | Skærmen, betalingen og butikkens besked |
| `apps/mobile/modules/external-purchase/` (ny) | Apples kald i Swift |

---

## Opgave 1: Prøv Stripes ark på en rigtig telefon

Det her er en prøve, der skal afgøre, om resten holder. Koden smides ud bagefter,
undtagen pakkerne og opsætningen.

**Filer:** `apps/mobile/package.json`, `apps/mobile/app.config.ts`,
`apps/mobile/.env.schema`, `apps/mobile/src/app/+native-intent.tsx` (ny)

- [x] **1. Installer**

```bash
cd apps/mobile && npx expo install @stripe/stripe-react-native
```

Forventet: `0.81.0` i `package.json`.

- [x] **2. Opsætning.** Tilføj i `plugins` i `app.config.ts`:

```ts
    // Stripes ark til købet (docs/DOMAIN.md, "Køb i mobilappen"). Apple Pay
    // kræver merchantIdentifier og slås til for sig.
    ['@stripe/stripe-react-native', { enableGooglePay: true }],
```

Tilføj `STRIPE_PUBLISHABLE_KEY` i pick-listen i `apps/mobile/.env.schema`.

- [x] **3. Retur fra MobilePay.** Telefonen åbner `storvify://stripe-redirect`.
Uden dette ville Expo Router lede efter en skærm med det navn. Opret
`apps/mobile/src/app/+native-intent.tsx`:

```tsx
import { handleURLCallback } from '@stripe/stripe-react-native';

// Stripe kommer tilbage fra MobilePay på storvify://stripe-redirect. Null
// betyder, at appen bliver på den skærm, den står på (betalingen).
export async function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  if (!path.includes('stripe-redirect')) return path;
  try {
    await handleURLCallback(path);
  } catch {
    // Webhooken afgør, om der er betalt, så en fejl her må ikke vælte appen.
  }
  return null;
}
```

- [x] **4. Byg og prøv** med en PaymentIntent på 249 kr. lavet i Stripes
testmiljø og en midlertidig knap i `app/dev/komponenter.tsx`, der kalder
`initPaymentSheet` og `presentPaymentSheet`.

```bash
cd apps/mobile && npx expo prebuild --platform ios --no-install && cd ios && LANG=en_US.UTF-8 pod install
```

Klager `pod install` over statiske frameworks, så installer
`expo-build-properties` og tilføj
`['expo-build-properties', { ios: { useFrameworks: 'dynamic' } }]`. Prøv så også
Google- og Apple-login igen, for det ændrer alle native pakker.

**Status 22. dec. 2026, iPhone-simulator, Stripes testmiljø:** arket viser
MobilePay og kort. MobilePay (testside), kort og lukning virker, og appen er
tilbage på samme skærm. `expo-build-properties` med dynamiske frameworks var
nødvendig. På en iPhone 15 (iOS 18.5) er MobilePay via testsiden også gået igennem
(`succeeded` i Stripe). Testkort og login med Google virker også på
iPhonen; Google krævede, at "Skip nonce checks" blev slået til i Supabase igen.
Lyden virker også.

**Android (Motorola Edge 50 Neo, Android 16):** arket viser også Google Pay, og
MobilePay virker i testmiljøet. En rigtig betaling på 5 kr. åbnede MobilePay-appen
(via en browserfane, der vises et par sekunder) og kom selv tilbage til arket.
Stripes gebyr var 1,88 kr.

**Mangler:** skiftet til den rigtige MobilePay-app på iPhone, login på Android og
login med Apple. Det prøves, når købet er færdigt (Udrulning, trin 3). Prøveskærmen er
slettet igen.

- [ ] **5. Godkend, før I går videre.** På iPhone og Android:
  - [x] Arket viser MobilePay og kort.
  - [ ] MobilePay skifter til betalingen og tilbage til samme skærm (Android: ja, iPhone: kun testsiden).
  - [x] Betalingen står som `succeeded` i Stripe.
  - [ ] Lukkes arket, sker der intet.
  - [ ] Login med Google og Apple virker stadig (Google på iPhone: ja).

**Virker skiftet til MobilePay ikke,** så stop her. Vipps skriver, at deres
app ikke åbner fra en WebView. Alternativet er en direkte integration med Vipps
MobilePay, og det er en anden plan.

- [ ] **6. Fjern prøveknappen. Stop: Marc committer.**

---

## Opgave 2: Databasen og skemaerne

**Filer:** `packages/shared/src/store.ts` (ny), `packages/shared/src/index.ts`,
`packages/db/src/schema/orders.ts`, `packages/db/src/schema/store-reports.ts`
(ny), `packages/db/src/schema/index.ts`

**Giver videre:** `StoreSchema`, `AppPaymentInput`, `AppPayment`,
`orders.stripePaymentIntentId`, `orders.store`, `orders.storeToken`,
`storeReports`

- [x] **1. `packages/shared/src/store.ts`**

```ts
import { z } from 'zod';

/** Butikken, appen er hentet fra. Et salg i appen skal meldes til den. */
export const StoreSchema = z.enum(['apple', 'google']);
export type Store = z.infer<typeof StoreSchema>;

/**
 * unused: Apple gav en kvittering, men der blev ikke købt. Det skal også meldes.
 */
export const StoreReportKindSchema = z.enum(['purchase', 'refund', 'unused']);
export type StoreReportKind = z.infer<typeof StoreReportKindSchema>;

/** manual: kan ikke sendes automatisk og skal med i den månedlige opgørelse. */
export const StoreReportStatusSchema = z.enum(['pending', 'sent', 'manual']);
export type StoreReportStatus = z.infer<typeof StoreReportStatusSchema>;

/** Købet fra mobilappen. At trykke "Betal" er afkaldet på fortrydelsesretten. */
export const AppPaymentInputSchema = z.object({
  pages: z.number().int().positive(),
  useCredit: z.boolean(),
  waiveWithdrawal: z.literal(true),
  // Null, når gavekortet dækker det hele, og under udvikling.
  store: StoreSchema.nullable(),
  storeToken: z.string().max(4000).nullable(),
});
export type AppPaymentInput = z.infer<typeof AppPaymentInputSchema>;

/** paid: kreditten betalte det hele. Ellers åbner clientSecret Stripes ark. */
export const AppPaymentSchema = z.object({
  paid: z.boolean(),
  clientSecret: z.string().nullable(),
});
export type AppPayment = z.infer<typeof AppPaymentSchema>;
```

Tilføj `export * from './store';` i `packages/shared/src/index.ts`.

- [x] **2. Kolonner i `orders`** efter `stripeSessionId`:

```ts
  // Køb i mobilappen betales med en PaymentIntent i stedet for en session.
  // En ordre har højst én af de to.
  stripePaymentIntentId: text().unique(),
  // Butikken, salget skal meldes til, og dens kvittering for købet.
  store: text().$type<Store>(),
  storeToken: text(),
```

Importér `type Store`, og skriv i tabellens kommentar, at mobilappen bruger en
PaymentIntent.

- [x] **3. `packages/db/src/schema/store-reports.ts`**

```ts
import {
  StoreReportKindSchema,
  StoreReportStatusSchema,
  StoreSchema,
  type Store,
  type StoreReportKind,
  type StoreReportStatus,
} from '@storvify/shared';
import { sql } from 'drizzle-orm';
import { check, index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { createdAt, oneOf, updatedAt } from './columns';
import { orders } from './orders';
import { refunds } from './refunds';

/**
 * Salg i mobilappen, der skal meldes til Apple eller Google (docs/DOMAIN.md,
 * "Køb i mobilappen"). Beløbet er kopieret hertil, og rækken overlever en
 * slettet bog, for meldingen er pligtig. Id'et er også meldingens id hos
 * butikken, så et nyt forsøg ikke tæller dobbelt. Uden policies: kun api'en og
 * workeren bruger tabellen.
 */
export const storeReports = pgTable(
  'store_reports',
  {
    id: uuid().primaryKey().defaultRandom(),
    store: text().$type<Store>().notNull(),
    kind: text().$type<StoreReportKind>().notNull(),
    status: text().$type<StoreReportStatus>().notNull().default('pending'),
    orderId: uuid().references(() => orders.id, { onDelete: 'set null' }),
    refundId: uuid().references(() => refunds.id, { onDelete: 'set null' }).unique(),
    // Refusionens salg.
    purchaseId: uuid(),
    token: text(),
    // I øre inkl. moms. 0 for unused.
    amount: integer().notNull(),
    currency: text().notNull(),
    occurredAt: timestamp({ withTimezone: true }).notNull(),
    sendAfter: timestamp({ withTimezone: true }).notNull(),
    sentAt: timestamp({ withTimezone: true }),
    error: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('store_reports_pending_idx').on(t.sendAfter).where(sql`status = 'pending'`),
    uniqueIndex('store_reports_order_kind_idx')
      .on(t.orderId, t.kind)
      .where(sql`kind <> 'refund'`),
    check('store_reports_store_check', oneOf('store', StoreSchema.options)),
    check('store_reports_kind_check', oneOf('kind', StoreReportKindSchema.options)),
    check('store_reports_status_check', oneOf('status', StoreReportStatusSchema.options)),
  ],
).enableRLS();
```

Eksportér den i `schema/index.ts` efter `./refunds`.

- [x] **4. Lav migrationen og læs den**

```bash
pnpm --filter @storvify/shared build && pnpm --filter @storvify/db generate
```

Forventet: `0095_*.sql` med tre nye kolonner, én ny tabel og `ENABLE ROW LEVEL
SECURITY`. Den må ikke indeholde `DROP`. Dev og prod deler database, så kør den
først, når Marc siger til.

**Status 22. dec. 2026:** `0095_app_payment.sql` er lavet og prøvet på en tom, lokal
database. Den er kørt på den rigtige database samme dag. Tabellen står i `docs/RETENTION.md`;
levetiden er ikke besluttet.

- [x] **5.** `pnpm typecheck`. **Stop: Marc committer.**

---

## Opgave 3: Api'en tager imod et køb fra appen

**Filer:** `apps/api/src/sample/payment-intents.ts` (ny),
`sample.service.ts`, `sample.controller.ts`, `payment-pending.ts`,
`apps/api/src/store-reports/store-reports.ts` (ny),
`packages/api-client/src/client.ts`, `hooks.tsx`
**Test:** `apps/api/src/sample/app-payment.test.ts` (ny),
`payment-pending.test.ts`

**Giver videre:** `POST /books/:id/sample/payment`, `api.books.pay(id, input)`,
`useAppPayment(id)`, `queuePurchase`, `queueUnused`, `queueRefund`

- [x] **1. Skriv testen.** Kopiér databaseopsætningen (`beforeEach` med PGlite)
fra `payment-pending.test.ts`. Resten:

```ts
vi.mock('varlock/env', () => ({
  ENV: { STRIPE_PRICE_ID: 'price_1', STRIPE_WEBHOOK_SECRET: 'whsec_1' },
}));

// Stripe som attrap, der husker betalingernes status.
const intents = new Map<string, { id: string; status: string; amount: number }>();
const stripe = {
  prices: { retrieve: async () => ({ unit_amount: 24900, currency: 'dkk' }) },
  paymentIntents: {
    create: vi.fn(async (params: { amount: number }) => {
      const id = `pi_${intents.size + 1}`;
      intents.set(id, { id, status: 'requires_payment_method', amount: params.amount });
      return { id, client_secret: `${id}_secret` };
    }),
    retrieve: async (id: string) => ({
      ...intents.get(id)!,
      latest_charge: { payment_method_details: { type: 'mobilepay' }, receipt_url: null },
    }),
    cancel: async (id: string) => {
      intents.get(id)!.status = 'canceled';
    },
  },
  // Signaturen er Stripes ansvar; testen sender hændelsen direkte.
  webhooks: { constructEvent: (payload: Buffer) => JSON.parse(payload.toString()) },
} as unknown as Stripe;

const continueWriting = vi.fn();
let bookId: string;
let service: SampleService;

async function setup() {
  intents.clear();
  const queue = { add: vi.fn(async () => ({})) } as never;
  const [book] = await db
    .insert(books)
    .values({ creatorId: USER, title: 'Mors bog', template: 'one-chapter', language: 'da' })
    .returning();
  bookId = book!.id;
  const booksService = {
    getAsCreator: async () => ({
      id: bookId, templateId: 'one-chapter', extraPages: 0, locale: 'da', progress: { stage: 'sample' },
    }),
    toldMinutesPerTopic: async () => [],
    continueWriting,
  } as never;
  service = new SampleService(
    db, booksService, queue, queue, queue, { start: vi.fn() } as never,
    new RefundsService(db, stripe), stripe, {} as never,
  );
}

const input = {
  pages: 10, useCredit: false, waiveWithdrawal: true, store: 'google', storeToken: 'tok_1',
} as const;
const event = (type: string, id: string) =>
  service.webhook(
    Buffer.from(JSON.stringify({
      type,
      data: { object: { id, amount: 24900, amount_received: 24900, currency: 'dkk', metadata: { extraPages: '0' } } },
    })),
    'sig',
  );
const credit = (amount: number) =>
  db.insert(creditEntries).values({ userId: USER, amount, currency: 'dkk', expiresOn: '2029-12-31' });

describe('køb i mobilappen', () => {
  beforeEach(setup);

  it('kun webhooken markerer bogen betalt, og salget meldes én gang', async () => {
    const payment = await service.pay(USER, bookId, input);
    expect(payment).toEqual({ paid: false, clientSecret: 'pi_1_secret' });
    expect((await db.select().from(books))[0]!.paidAt).toBeNull();

    await event('payment_intent.succeeded', 'pi_1');
    await event('payment_intent.succeeded', 'pi_1');

    expect((await db.select().from(books))[0]!.paidAt).not.toBeNull();
    expect((await db.select().from(orders))[0]).toMatchObject({ amount: 24900, paymentMethod: 'mobilepay' });
    expect(await db.select().from(storeReports)).toMatchObject([
      { kind: 'purchase', store: 'google', token: 'tok_1', amount: 24900 },
    ]);
  });

  it('gavekortet trækkes fra, og kun resten betales', async () => {
    await credit(10000);
    await service.pay(USER, bookId, { ...input, useCredit: true });
    expect(intents.get('pi_1')!.amount).toBe(14900);
  });

  it('dækker gavekortet det hele, er bogen betalt uden Stripe og uden melding', async () => {
    await credit(24900);
    const payment = await service.pay(USER, bookId, { ...input, useCredit: true, store: null, storeToken: null });
    expect(payment).toEqual({ paid: true, clientSecret: null });
    expect(intents.size).toBe(0);
    expect(await db.select().from(storeReports)).toEqual([]);
  });

  it('et nyt køb annullerer det gamle og giver kreditten fri', async () => {
    await credit(10000);
    await service.pay(USER, bookId, { ...input, useCredit: true });
    await service.pay(USER, bookId, { ...input, useCredit: true });
    expect(intents.get('pi_1')!.status).toBe('canceled');
    expect(intents.get('pi_2')!.amount).toBe(14900);
  });

  it('er det gamle køb betalt, kan der ikke købes igen', async () => {
    await service.pay(USER, bookId, input);
    intents.get('pi_1')!.status = 'succeeded';
    await expect(service.pay(USER, bookId, input)).rejects.toThrow(ConflictException);
  });
});
```

- [x] **2. Se den fejle**

```bash
pnpm --filter @storvify/api test app-payment
```

Forventet: FAIL, `service.pay is not a function`.

- [x] **3. `apps/api/src/sample/payment-intents.ts`**

```ts
import { ConflictException } from '@nestjs/common';
import { creditEntries, orders, type Db } from '@storvify/db';
import { and, eq, exists, isNotNull, isNull, lt } from 'drizzle-orm';
import type Stripe from 'stripe';
import { releaseCredit } from '../credits/credits';

// Så længe holder et opgivet køb på kreditten, som på web.
const HOLD_MS = 31 * 60 * 1000;

/** Pengene er trukket eller på vej, så købet kan ikke stoppes. */
export const isTaken = (status: Stripe.PaymentIntent.Status): boolean =>
  status === 'succeeded' || status === 'processing';

async function cancel(db: Db, stripe: Stripe, orderId: string, intentId: string): Promise<boolean> {
  const intent = await stripe.paymentIntents.retrieve(intentId);
  if (isTaken(intent.status)) return false;
  if (intent.status !== 'canceled') await stripe.paymentIntents.cancel(intentId);
  await releaseCredit(db, orderId);
  return true;
}

const openIntents = and(isNull(orders.paidAt), isNotNull(orders.stripePaymentIntentId));

/** Før et nyt køb af bogen: de gamle betalinger i appen stoppes, så man ikke betaler to gange. */
export async function cancelBookIntents(db: Db, stripe: Stripe, bookId: string): Promise<void> {
  const open = await db
    .select({ id: orders.id, intentId: orders.stripePaymentIntentId })
    .from(orders)
    .where(and(eq(orders.bookId, bookId), openIntents));
  for (const order of open) {
    if (!(await cancel(db, stripe, order.id, order.intentId!))) {
      throw new ConflictException('The book is already paid');
    }
  }
}

/**
 * En PaymentIntent udløber ikke af sig selv som en Checkout-session. Derfor
 * frigives kreditten fra brugerens opgivne køb, når kreditten læses.
 */
export async function releaseStaleIntents(db: Db, stripe: Stripe, userId: string): Promise<void> {
  const stale = await db
    .select({ id: orders.id, intentId: orders.stripePaymentIntentId })
    .from(orders)
    .where(
      and(
        eq(orders.userId, userId),
        openIntents,
        lt(orders.createdAt, new Date(Date.now() - HOLD_MS)),
        exists(db.select({ id: creditEntries.id }).from(creditEntries).where(eq(creditEntries.orderId, orders.id))),
      ),
    );
  for (const order of stale) await cancel(db, stripe, order.id, order.intentId!);
}
```

- [x] **4. `apps/api/src/store-reports/store-reports.ts`**

```ts
import { orders, refunds, storeReports, type Tx } from '@storvify/db';
import { and, eq } from 'drizzle-orm';

type Order = typeof orders.$inferSelect;
type RefundRow = typeof refunds.$inferSelect;

// Apple skal også have besked om en kvittering, der ikke blev til et køb.
const UNUSED_AFTER_MS = 24 * 60 * 60 * 1000;

/** Kvitteringen er udleveret. Bliver der ikke købt inden et døgn, meldes den ubrugt. */
export async function queueUnused(tx: Tx, order: Order): Promise<void> {
  if (order.store !== 'apple' || !order.storeToken) return;
  await tx.insert(storeReports).values({
    store: 'apple',
    kind: 'unused',
    orderId: order.id,
    token: order.storeToken,
    amount: 0,
    currency: 'dkk',
    occurredAt: order.createdAt,
    sendAfter: new Date(order.createdAt.getTime() + UNUSED_AFTER_MS),
  });
}

/** Salget skal meldes. Kaldes i samme transaktion, som markerer ordren betalt. */
export async function queuePurchase(tx: Tx, order: Order): Promise<void> {
  if (!order.store || !order.paidAt || !order.amount) return;
  await tx
    .delete(storeReports)
    .where(and(eq(storeReports.orderId, order.id), eq(storeReports.kind, 'unused'), eq(storeReports.status, 'pending')));
  await tx
    .insert(storeReports)
    .values({
      store: order.store,
      kind: 'purchase',
      // Uden kvittering kan salget ikke sendes automatisk (iOS før 27.2).
      status: order.storeToken ? 'pending' : 'manual',
      orderId: order.id,
      token: order.storeToken,
      amount: order.amount,
      currency: order.currency ?? 'dkk',
      occurredAt: order.paidAt,
      sendAfter: order.paidAt,
    })
    .onConflictDoNothing();
}

/** En gennemført refusion, også en delvis. Kun hvis salget var i appen. */
export async function queueRefund(tx: Tx, refund: RefundRow): Promise<void> {
  if (!refund.orderId || !refund.succeededAt) return;
  const [purchase] = await tx
    .select()
    .from(storeReports)
    .where(and(eq(storeReports.orderId, refund.orderId), eq(storeReports.kind, 'purchase')));
  if (!purchase) return;
  await tx
    .insert(storeReports)
    .values({
      store: purchase.store,
      kind: 'refund',
      status: purchase.status === 'manual' ? 'manual' : 'pending',
      orderId: refund.orderId,
      refundId: refund.id,
      purchaseId: purchase.id,
      token: purchase.token,
      amount: refund.amount,
      currency: refund.currency,
      occurredAt: refund.succeededAt,
      sendAfter: refund.succeededAt,
    })
    .onConflictDoNothing();
}
```

- [x] **5. Del `checkout` i to i `sample.service.ts`.** Flyt alt fra starten af
`checkout` til og med `if (credit === total)` til en fælles metode. Adfærden på
web er den samme, bortset fra at den nu også stopper et åbent køb i appen.

```ts
  // Fælles for købet på web og i mobilappen: længden tjekkes, ældre køb
  // stoppes, ordren oprettes, og kreditten reserveres. due 0: kreditten
  // betalte det hele, og bogen er betalt.
  private async openOrder(
    userId: string,
    bookId: string,
    input: {
      pages?: number;
      useCredit: boolean;
      waiveWithdrawal: boolean;
      store?: Store | null;
      storeToken?: string | null;
    },
  ) {
    const { book, paid } = await this.sampleBook(userId, bookId);
    if (paid) throw new ConflictException('The book is already paid');
    // Længden vælges mellem bogtypens og den, materialet kan bære
    // (docs/DOMAIN.md, "Sider og pris").
    const chosen = input.pages ?? bookPages(book.templateId);
    if (!isPageChoice(book.templateId, await this.books.toldMinutesPerTopic(bookId), chosen)) {
      throw new BadRequestException('The length is not available');
    }
    const extraPages = chosen - BASE_PAGES;
    const bookExtraPages = chosen - bookPages(book.templateId);
    const base = await this.basePrice();
    if (!base) throw new Error('Could not fetch the book price');
    const total = pagesPrice(base.amount, chosen);

    await this.grantCredit(userId, base);
    // Et tidligere køb, der ikke blev betalt, kan holde på kreditten.
    await this.cancelOpenCheckouts(bookId);
    await cancelBookIntents(this.db, this.stripe, bookId);
    await releaseStaleIntents(this.db, this.stripe, userId);

    const { orderId, credit } = await this.db.transaction(async (tx) => {
      const [order] = await tx
        .insert(orders)
        .values({
          bookId,
          userId,
          withdrawalWaivedAt: input.waiveWithdrawal ? new Date() : null,
          store: input.store ?? null,
          storeToken: input.storeToken ?? null,
        })
        .returning();
      const credit = input.useCredit ? await reserveCredit(tx, userId, order!.id, base.currency, total) : 0;
      if (credit === total) {
        await tx
          .update(orders)
          .set({ paidAt: new Date(), amount: 0, currency: base.currency })
          .where(eq(orders.id, order!.id));
        await this.markBookPaid(tx, order!.id, bookId, userId, bookExtraPages);
      }
      await queueUnused(tx, order!);
      return { orderId: order!.id, credit };
    });
    if (credit === total) {
      this.logger.log(`Book ${bookId} is paid with credit`);
      await this.afterPaid(bookId, orderId);
    }
    return { book, base, orderId, credit, due: total - credit, extraPages, bookExtraPages };
  }

  // Købet i mobilappen (docs/DOMAIN.md, "Køb i mobilappen"): appen åbner
  // Stripes ark med clientSecret, og webhooken markerer bogen betalt.
  async pay(userId: string, bookId: string, input: AppPaymentInput, email?: string): Promise<AppPayment> {
    const { base, orderId, due, bookExtraPages } = await this.openOrder(userId, bookId, input);
    if (due === 0) return { paid: true, clientSecret: null };
    let intent: Stripe.PaymentIntent;
    try {
      intent = await this.stripe.paymentIntents.create(
        {
          amount: due,
          currency: base.currency,
          // Metoderne vælges i Stripe-dashboardet, som på web.
          automatic_payment_methods: { enabled: true },
          receipt_email: email,
          metadata: { bookId, userId, orderId, extraPages: String(bookExtraPages) },
        },
        { idempotencyKey: `order_${orderId}` },
      );
      if (!intent.client_secret) throw new Error('Stripe returned no client secret');
    } catch (err) {
      await releaseCredit(this.db, orderId);
      await this.db.delete(orders).where(eq(orders.id, orderId));
      throw err;
    }
    await this.db.update(orders).set({ stripePaymentIntentId: intent.id }).where(eq(orders.id, orderId));
    return { paid: false, clientSecret: intent.client_secret };
  }
```

`checkout` begynder derefter sådan, og resten (fra `let session`) er uændret:

```ts
    const { book, base, orderId, credit, due, extraPages, bookExtraPages } = await this.openOrder(userId, bookId, {
      pages,
      useCredit,
      waiveWithdrawal,
    });
    const back = `${appUrl}/books/${bookId}/sample`;
    if (due === 0) return { url: `${back}?paid=1`, clientSecret: null };
```

Kald også `releaseStaleIntents(this.db, this.stripe, userId)` i `get`, lige før
`grantCredit`, så brugeren ser sin kredit igen.

- [x] **6. Webhooken.** Indsæt efter refusionerne i `webhook`:

```ts
    // Køb i mobilappen. En Checkout-session sender også payment_intent.succeeded,
    // men dens id står ikke på en ordre, så den springes over.
    if (event.type === 'payment_intent.canceled') {
      const [order] = await this.db
        .select({ id: orders.id })
        .from(orders)
        .where(and(eq(orders.stripePaymentIntentId, event.data.object.id), isNull(orders.paidAt)));
      if (order) await releaseCredit(this.db, order.id);
      return;
    }
    if (event.type === 'payment_intent.succeeded') return this.intentPaid(event.data.object);
```

```ts
  // Idempotent som resten af webhooken: afterPaid kører også ved en gentaget
  // hændelse, så et job, der ikke kom i kø, lægges igen.
  private async intentPaid(intent: Stripe.PaymentIntent): Promise<void> {
    const mine = eq(orders.stripePaymentIntentId, intent.id);
    const [known] = await this.db.select({ id: orders.id }).from(orders).where(mine);
    if (!known) return;
    const details = await this.payment(intent.id);
    await this.db.transaction(async (tx) => {
      const [order] = await tx
        .update(orders)
        .set({ paidAt: new Date(), amount: intent.amount_received, currency: intent.currency, ...details })
        .where(and(mine, isNull(orders.paidAt)))
        .returning();
      if (!order) return;
      await this.markBookPaid(tx, order.id, order.bookId, order.userId, Number(intent.metadata.extraPages ?? 0) || 0);
      await queuePurchase(tx, order);
      this.logger.log(`Book ${order.bookId} is paid in the app`);
    });
    const [paid] = await this.db
      .select({ id: orders.id, bookId: orders.bookId })
      .from(orders)
      .where(and(mine, isNotNull(orders.paidAt)));
    if (paid) await this.afterPaid(paid.bookId, paid.id);
  }
```

Lad `payment` tage betalingens id i stedet for sessionen, og hent id'et i
webhookens gamle del:

```ts
  private async payment(id: string | null): Promise<{ paymentMethod: string | null; receiptUrl: string | null }> {
    if (!id) return { paymentMethod: null, receiptUrl: null };
    try {
      const intent = await this.stripe.paymentIntents.retrieve(id, { expand: ['latest_charge'] });
      const charge = typeof intent.latest_charge === 'object' ? intent.latest_charge : null;
      return { paymentMethod: charge?.payment_method_details?.type ?? null, receiptUrl: charge?.receipt_url ?? null };
    } catch (err) {
      this.logger.error(`Could not fetch the payment ${id}: ${String(err)}`);
      return { paymentMethod: null, receiptUrl: null };
    }
  }
```

```ts
    const intentId = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
    const paid = { paidAt, amount: session.amount_total, currency: session.currency, ...(await this.payment(intentId ?? null)) };
```

- [x] **7. Ventende betaling.** I `payment-pending.ts`: fjern
`isNotNull(orders.stripeSessionId)` fra `where`, vælg begge id'er, og brug:

```ts
  for (const { sessionId, intentId } of open) {
    if (sessionId && (await stripe.checkout.sessions.retrieve(sessionId)).status === 'complete') return true;
    if (intentId && isTaken((await stripe.paymentIntents.retrieve(intentId)).status)) return true;
  }
```

Tilføj i `payment-pending.test.ts` en ordre med `stripePaymentIntentId: 'pi_done'`,
hvor attrappen svarer `succeeded`, og forvent `true`.

- [x] **8. Ruten** i `SampleController`:

```ts
  @Post('payment')
  pay(
    @UserId() userId: string,
    @UserEmail() email: string | undefined,
    @Param('id', BookIdPipe) id: string,
    @Body(new ZodValidationPipe(AppPaymentInputSchema)) input: AppPaymentInput,
  ): Promise<AppPayment> {
    return this.sample.pay(userId, id, input, email);
  }
```

`client.ts` ved siden af `checkout`, og `hooks.tsx` ved siden af `useCheckout`:

```ts
      pay: (id: string, input: AppPaymentInput): Promise<AppPayment> =>
        request(AppPaymentSchema, `/books/${encodeURIComponent(id)}/sample/payment`, { method: 'POST', body: JSON.stringify(input) }),
```

```ts
// Købet i mobilappen. Svaret åbner Stripes ark, medmindre kreditten betalte det hele.
export function useAppPayment(id: string) {
  const api = useApiClient();
  return useMutation({ mutationFn: (input: AppPaymentInput) => api.books.pay(id, input) });
}
```

- [x] **9. Kør alt.** `pnpm --filter @storvify/api test` og `pnpm typecheck`. Køb derefter
en bog på web lokalt med testkort og `stripe listen` (tilføj de to nye
hændelser), for `checkout` er flyttet rundt.

**Status 22. dec. 2026:** prøvet mod Stripes testmiljø med en midlertidig
database i hukommelsen: et køb i appen med gavekort og et køb på web med testkort.
Webhookens hændelser blev bygget af testen, ikke sendt af `stripe listen`.
Testnøglen i Development mangler PaymentIntents: Write og Coupons: Write, så
appens betaling blev oprettet med Stripes CLI, og web blev prøvet uden gavekort.
To tests er kommet til: web stopper et åbent køb i appen, og et opgivet køb
slipper kreditten efter en halv time.

- [ ] **10. Stop: Marc committer.** Afklaring F og G skal være på plads, før det
udrulles.

---

## Opgave 4: Refusion og admin for køb i appen

Uden denne kan et køb fra appen ikke refunderes, fordi koden kræver en
Checkout-session.

**Filer:** `apps/api/src/refunds/refunds.service.ts`,
`apps/api/src/customers/customers.service.ts`
**Test:** `apps/api/src/refunds/refunds.test.ts`

- [x] **1. Skriv testen**

```ts
  it('et køb i mobilappen kan refunderes, og refusionen meldes til butikken', async () => {
    const { bookId, orderId } = await paidBook();
    await db.update(orders).set({ stripeSessionId: null, stripePaymentIntentId: 'pi_app' }).where(eq(orders.id, orderId));
    await db.insert(storeReports).values({
      store: 'google', kind: 'purchase', status: 'sent', orderId, token: 'tok', amount: 29900,
      currency: 'dkk', occurredAt: new Date(), sendAfter: new Date(),
    });

    const refund = await service.request(MARC, 'superadmin', full(orderId));
    expect(stripe.refunds.create.mock.calls[0]![0]).toMatchObject({ payment_intent: 'pi_app' });
    await service.sync(stripeRefund({ id: 're_1', status: 'succeeded', amount: 29900, metadata: { refundId: refund.id } }));

    expect((await db.select().from(books).where(eq(books.id, bookId)))[0]!.paidAt).toBeNull();
    const reports = await db.select().from(storeReports).where(eq(storeReports.kind, 'refund'));
    expect(reports).toMatchObject([{ amount: 29900, status: 'pending' }]);
  });
```

Kør den: FAIL med "The purchase has no card payment".

- [x] **2. Ret `refunds.service.ts`:**
  - `Purchase` får `paymentIntentId: string | null`. For en bog er det
    `order.stripePaymentIntentId`, for et gavekort `null`.
  - `approve`: `const paymentIntent = purchase.paymentIntentId ?? (await this.paymentIntent(purchase.sessionId!));`
  - `assertRefundable`: `if ((!purchase.sessionId && !purchase.paymentIntentId) || purchase.amount <= 0)`
  - `sync`: tilføj før `afterSucceeded`:
    `if (status === 'succeeded') await queueRefund(tx, changed);`
  - `fromDashboard`: find ordren på betalingens id først:

```ts
    const [appOrder] = await this.db.select({ id: orders.id }).from(orders).where(eq(orders.stripePaymentIntentId, intent));
    let order = appOrder;
    let gift: { id: string } | undefined;
    if (!order) {
      const sessions = await this.stripe.checkout.sessions.list({ payment_intent: intent, limit: 1 });
      const sessionId = sessions.data[0]?.id;
      if (!sessionId) {
        this.logger.warn(`Refusion ${refund.id} hører ikke til et køb hos os`);
        return null;
      }
      [order] = await this.db.select({ id: orders.id }).from(orders).where(eq(orders.stripeSessionId, sessionId));
      if (!order) {
        [gift] = await this.db.select({ id: giftCards.id }).from(giftCards).where(eq(giftCards.stripeSessionId, sessionId));
      }
    }
    if (!order && !gift) return null;
```

- [x] **3. Admin.** I `customers.service.ts` skal en bogs `stripeUrl` og
`refunds` bruge `order.stripeSessionId ?? order.stripePaymentIntentId`. Sæt
`stripeUrl` på bogens linje efter `...common(order)`. Et testkøb fra appen linker
til live-dashboardet, fordi betalingens id ikke viser, at det er en test.

- [x] **4.** `pnpm --filter @storvify/api test` og `pnpm typecheck`.
- [ ] **5. Stop: Marc committer.**

**Status 22. dec. 2026:** Bygget. Ud over planens test er der en for en refusion
lavet i Stripe-dashboardet og en for kundens side i admin. Prøvet i Stripes
testmiljø med Stripe CLI og en midlertidig database: en delvis refusion lod bogen
være betalt, resten låste den, gav kreditten tilbage, og begge blev lagt i kø til
butikken. Samme dag fik testnøglen i Development PaymentIntents, Coupons og Charges
and Refunds: Write, og hele turen gik igennem med den: app-køb med gavekort,
web-køb med gavekort, betaling og fuld refusion.

---

## Opgave 5: Butikkens besked i appen

**Filer:** `apps/mobile/modules/external-purchase/` (ny),
`apps/mobile/src/features/buy/store.ts`, `store.ios.ts`, `store.android.ts`
(nye), `apps/mobile/package.json`, `apps/mobile/app.config.ts`

**Giver videre:** `canBuy(): Promise<boolean>` og
`askStore(): Promise<StoreAnswer>`

- [x] **1. Apples kald.** De tre kald er typetjekket mod iOS 26.5-SDK'et på Marcs
Mac. `expo-iap` kan ikke bruges på iOS, fordi den kun har beskeden til links ud
af appen.

`modules/external-purchase/expo-module.config.json`:

```json
{ "platforms": ["apple"], "apple": { "modules": ["ExternalPurchaseModule"] } }
```

`modules/external-purchase/ios/ExternalPurchase.podspec`:

```ruby
Pod::Spec.new do |s|
  s.name           = 'ExternalPurchase'
  s.version        = '1.0.0'
  s.summary        = 'Apples besked om betaling uden om App Store'
  s.author         = 'Storvify'
  s.homepage       = 'https://storvify.com'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.swift'
end
```

`modules/external-purchase/ios/ExternalPurchaseModule.swift`:

```swift
import ExpoModulesCore
import StoreKit

// Betaling uden om App Store i EU (docs/DOMAIN.md, "Køb i mobilappen").
// Tilladelsen virker fra iOS 26.2, og kvitteringen findes i EU fra iOS 27.2.
public class ExternalPurchaseModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ExternalPurchase")

    AsyncFunction("isEligible") { () async -> Bool in
      guard #available(iOS 26.2, *), AppStore.canMakePayments else { return false }
      return await ExternalPurchaseCustomLink.isEligible
    }

    // Sandt, når brugeren går videre. Apple viser ikke arket igen, hvis
    // brugeren har valgt det fra, og svarer så ja med det samme.
    AsyncFunction("showNotice") { () async throws -> Bool in
      guard #available(iOS 26.2, *) else { return false }
      return try await ExternalPurchaseCustomLink.showNotice(type: .withinApp) == .continued
    }

    AsyncFunction("token") { () async throws -> String? in
      guard #available(iOS 27.2, *) else { return nil }
      return try await ExternalPurchaseCustomLink.token(for: "IN_APP")?.value
    }
  }
}
```

`modules/external-purchase/index.ts`:

```ts
import { requireNativeModule } from 'expo';

export const ExternalPurchase = requireNativeModule<{
  isEligible(): Promise<boolean>;
  showNotice(): Promise<boolean>;
  token(): Promise<string | null>;
}>('ExternalPurchase');
```

- [x] **2. Google.** `npx expo install expo-iap@6.8.0`, tilføj `'expo-iap'` i
`plugins`, og hold den ude af iOS i `package.json`:

```json
  "expo": { "autolinking": { "ios": { "exclude": ["expo-iap"] } } }
```

- [x] **3. Fælles type og de to platforme**

`store.ts` (typen, og det TypeScript slår op i):

```ts
import type { Store } from '@storvify/shared';

/** token er butikkens kvittering, som api'en gemmer til meldingen af salget. */
export type StoreAnswer = { go: false } | { go: true; store: Store | null; token: string | null };

export declare function canBuy(): Promise<boolean>;
export declare function askStore(): Promise<StoreAnswer>;
```

`store.ios.ts`:

```ts
import { ExternalPurchase } from '../../../modules/external-purchase';
import type { StoreAnswer } from './store';

// Under udvikling har appen ikke Apples tilladelse, så beskeden springes over.
export const canBuy = async (): Promise<boolean> => __DEV__ || ExternalPurchase.isEligible();

export async function askStore(): Promise<StoreAnswer> {
  if (__DEV__ && !(await ExternalPurchase.isEligible())) return { go: true, store: null, token: null };
  if (!(await ExternalPurchase.showNotice())) return { go: false };
  return { go: true, store: 'apple', token: await ExternalPurchase.token() };
}
```

`store.android.ts`:

```ts
import {
  createBillingProgramReportingDetailsAndroid,
  initConnection,
  isBillingProgramAvailableAndroid,
  showAlternativeBillingOnlyInformationDialogAndroid,
} from 'expo-iap';
import type { StoreAnswer } from './store';

const PROGRAM = 'alternative-billing-only';
// Googles svarkode for "OK".
const OK = 0;

export async function canBuy(): Promise<boolean> {
  if (__DEV__) return true;
  try {
    await initConnection({ enableBillingProgramAndroid: PROGRAM });
    return (await isBillingProgramAvailableAndroid(PROGRAM)).isAvailable;
  } catch {
    return false;
  }
}

// Google kræver beskeden før hvert køb og en ny kvittering pr. køb.
export async function askStore(): Promise<StoreAnswer> {
  if (__DEV__) return { go: true, store: null, token: null };
  const { responseCode } = await showAlternativeBillingOnlyInformationDialogAndroid();
  if (responseCode !== OK) return { go: false };
  const { externalTransactionToken } = await createBillingProgramReportingDetailsAndroid(PROGRAM);
  return { go: true, store: 'google', token: externalTransactionToken };
}
```

- [x] **4. Apples tilladelse, først når afklaring B er på plads** (ellers kan
appen ikke signeres). I `ios` i `app.config.ts`:

```ts
    // Betaling uden om App Store. Kun lande, appen udgives i.
    entitlements: { 'com.apple.developer.storekit.custom-purchase-link.allowed-regions': ['dk'] },
```

Slå også tilladelsen til på App ID'et `com.storvify.app`.

- [x] **5.** `pnpm --filter @storvify/mobile typecheck`, og byg begge platforme.
- [ ] **6. Stop: Marc committer.**

**Status 22. dec. 2026:** Trin 1-5 er bygget. Marc har slået tilladelsen til på
App ID'et, men der er ikke lavet et signeret build med den endnu.
Android (debug) og iPhone (debug, uden signering, Xcode 27.3) bygger. Beskederne er
ikke set på en telefon: de kræver Apples og Googles godkendelse (B og D), og
skærmen, der kalder dem, kommer i opgave 6.

- Apple har nye udgaver af `showNotice` og `token` fra iOS 27.2 og kalder dem her
  forældede. De beholdes, for de nye kan kun bygges med Xcode 27.2 eller nyere, og
  Expos image til SDK 58 har efter dokumentationen 27.1.
- `IN_APP` er rigtig i EU fra iOS 27.2 med vores tilladelse (Apples side
  "Receiving and decoding external purchase tokens"). `ACQUISITION` og `SERVICES`
  hører til en anden tilladelse.

---

## Opgave 6: Betalingsskærmen i appen

**Filer:** `apps/mobile/src/features/buy/use-payment.ts`, `buy-screen.tsx`
(nye), `apps/mobile/src/app/(app)/books/[id]/buy.tsx` (ny),
`(app)/_layout.tsx`, `features/sample/use-buy.ts`,
`features/sample/sample-screen.tsx`, `components/legal-sheet.tsx`,
`app.da.json`, `app.en.json`

- [x] **1. Tekster**

| Nøgle | Dansk | Engelsk |
|---|---|---|
| `mobile.buy.failed` | Betalingen gik ikke igennem. Der er ikke trukket penge. Prøv igen. | The payment didn't go through. You haven't been charged. Try again. |
| `mobile.buy.update` | Køb i appen kræver iOS 26.2 eller nyere. Opdater din iPhone under Indstillinger, Generelt, Softwareopdatering. | Buying in the app requires iOS 26.2 or later. Update your iPhone in Settings, General, Software Update. |
| `mobile.buy.unavailable` | Du kan ikke købe i appen på denne telefon. | You can't buy in the app on this phone. |

- [x] **2. `use-payment.ts`**

```ts
import { queryKeys, useAppPayment } from '@storvify/api-client';
import { bookPath, type AppTextKey } from '@storvify/shared';
import { PaymentSheetError, useStripe } from '@stripe/stripe-react-native';
import { useQueryClient } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Sentry } from '../../lib/sentry';
import { useTheme } from '../../lib/theme';
import { askStore } from './store';

/**
 * Betalingen: butikkens besked, ordren i api'en og Stripes ark. Går den
 * igennem, viser overblikket takken og venter på webhooken; kun den markerer
 * bogen betalt.
 */
export function usePayment(id: string) {
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const { mutateAsync } = useAppPayment(id);
  const { scheme, colors } = useTheme();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AppTextKey | null>(null);

  // Smagsprøven tages af stakken, så "tilbage" ikke viser købet igen.
  function thanks() {
    void queryClient.invalidateQueries({ queryKey: queryKeys.books.sample(id) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.books.detail(id) });
    router.dismissTo('/');
    router.push(`${bookPath(id, 'story')}?paid=1` as Href);
  }

  async function pay({ pages, useCredit, due }: { pages: number; useCredit: boolean; due: number }) {
    setBusy(true);
    setError(null);
    try {
      // Dækker gavekortet det hele, er der intet salg at spørge butikken om.
      const answer = due > 0 ? await askStore() : { go: true as const, store: null, token: null };
      if (!answer.go) return;
      const payment = await mutateAsync({
        pages,
        useCredit,
        waiveWithdrawal: true,
        store: answer.store,
        storeToken: answer.token,
      });
      if (payment.paid) return thanks();
      const opened = await initPaymentSheet({
        merchantDisplayName: 'Storvify',
        paymentIntentClientSecret: payment.clientSecret!,
        returnURL: 'storvify://stripe-redirect',
        googlePay: { merchantCountryCode: 'DK', testEnv: __DEV__ },
        style: scheme === 'dark' ? 'alwaysDark' : 'alwaysLight',
        appearance: { colors: { primary: colors.primary } },
      });
      if (opened.error) throw new Error(opened.error.message);
      const result = await presentPaymentSheet();
      if (!result.error) return thanks();
      // Brugeren lukkede arket: intet er sket, og der er ingen fejl at vise.
      if (result.error.code !== PaymentSheetError.Canceled) setError('mobile.buy.failed');
    } catch (err) {
      Sentry.captureException(err);
      setError('sample.checkoutError');
    } finally {
      setBusy(false);
    }
  }

  return { busy, error, pay };
}
```

- [x] **3. `buy-screen.tsx`**

```tsx
import { useBook, useBookSample } from '@storvify/api-client';
import { BASE_PAGES, bookPath, formatPrice, PAGE_STEP, pagesPrice, type BookSample } from '@storvify/shared';
import { StripeProvider } from '@stripe/stripe-react-native';
import { Redirect, router, type Href } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ENV } from 'varlock/env';
import { Icon } from '../../components/icons';
import { LegalSheet } from '../../components/legal-sheet';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Loading } from '../../components/ui/loading';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { canBuy } from './store';
import { usePayment } from './use-payment';

/**
 * Købet i mobilappen (webbens pages/book/buy.tsx på mobilbredde): længden,
 * gavekortet, prisen og "Betal", som åbner Stripes ark.
 */
export function BuyScreen({ id }: { id: string }) {
  const { data: book, isPending } = useBook(id);
  const sample = useBookSample(id);
  if (isPending || sample.isPending) return <Loading />;
  if (!book) return <Redirect href="/" />;
  // Betalt eller undervejs: smagsprøven ved, hvor brugeren skal hen.
  if (!sample.data?.basePrice || sample.data.paid || sample.data.paymentPending) {
    return <Redirect href={bookPath(id, 'sample') as Href} />;
  }
  return (
    <StripeProvider publishableKey={ENV.STRIPE_PUBLISHABLE_KEY} urlScheme="storvify">
      <Form id={id} title={book.title} locale={book.locale} sample={sample.data} base={sample.data.basePrice} />
    </StripeProvider>
  );
}

function Form({
  id,
  title,
  locale,
  sample,
  base,
}: {
  id: string;
  title: string;
  locale: string;
  sample: BookSample;
  base: NonNullable<BookSample['basePrice']>;
}) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const recommended = Math.max(sample.pages, sample.recommendedPages);
  const options: number[] = [];
  for (let pages = sample.pages; pages <= recommended; pages += PAGE_STEP) options.push(pages);
  const [pages, setPages] = useState(recommended);
  const [useCredit, setUseCredit] = useState(false);
  const [terms, setTerms] = useState(false);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const { busy, error, pay } = usePayment(id);
  useEffect(() => {
    void canBuy().then(setAllowed, () => setAllowed(false));
  }, []);

  const money = (amount: number) => formatPrice({ amount, currency: base.currency }, locale);
  const total = pagesPrice(base.amount, pages);
  const covered = useCredit ? Math.min(sample.credit, total) : 0;
  const due = total - covered;
  // Gavekortet kan altid betale det hele; kun penge kræver butikkens ja.
  const blocked = due > 0 && allowed === false;

  return (
    <View className="flex-1 bg-base-100">
      <View style={{ paddingTop: insets.top }} className="flex-row px-2 pb-1">
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => router.back()}
          className="min-h-12 flex-row items-center gap-1 rounded-field pl-2 pr-4 active:bg-base-200"
        >
          <Icon name="chevronLeft" size={24} />
          <Text className="font-sans-medium">{t('buy.back')}</Text>
        </Pressable>
      </View>

      <ScrollView className="flex-1" contentContainerClassName="gap-7 px-4 pb-10 pt-3">
        <Text variant="h1" accessibilityRole="header">
          {t('buy.eyebrow')}
        </Text>

        {options.length > 1 ? (
          <View className="gap-3">
            <Text accessibilityRole="header" className="font-sans-bold">
              {t('buy.lengthTitle')}
            </Text>
            <Text muted>{t('buy.lengthLead', { pages: recommended })}</Text>
            <View accessibilityRole="radiogroup" className="gap-2">
              {options.map((option) => {
                const on = option === pages;
                const color = on ? 'text-primary-content' : 'text-base-content';
                return (
                  <Pressable
                    key={option}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on, disabled: busy }}
                    disabled={busy}
                    onPress={() => setPages(option)}
                    className={`min-h-14 flex-row items-center gap-2.5 rounded-box px-4 active:opacity-80 ${on ? 'bg-primary' : 'bg-base-200'}`}
                  >
                    <Text className={`font-sans-bold ${color}`}>{t('buy.pages', { pages: option })}</Text>
                    {option === recommended ? (
                      <View className="rounded-full bg-accent px-2.5 py-0.5">
                        <Text variant="bodySm" className="font-sans-bold text-accent-content">
                          {t('buy.recommended')}
                        </Text>
                      </View>
                    ) : null}
                    <Text className={`ml-auto ${color}`}>{money(pagesPrice(base.amount, option))}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text variant="bodySm" muted>
              {t('buy.lengthNote')}
            </Text>
          </View>
        ) : null}

        {sample.credit > 0 ? (
          <View className="flex-row items-center gap-4 rounded-box bg-base-200 p-5">
            <View className="flex-1 gap-1">
              <Text className="font-sans-bold">{t('buy.giftHave', { amount: money(sample.credit) })}</Text>
              <Text variant="bodySm" muted>
                {!useCredit ? t('buy.giftOff') : due > 0 ? t('buy.partial') : t('buy.giftCovers')}
              </Text>
            </View>
            <Switch
              accessibilityLabel={t('buy.giftUse')}
              value={useCredit}
              disabled={busy}
              onValueChange={setUseCredit}
            />
          </View>
        ) : null}

        <View className="gap-3 rounded-box border border-base-300 bg-base-200 p-5">
          <Text className="font-sans-bold">{title}</Text>
          <Line label={t('buy.base', { pages: BASE_PAGES })}>{money(base.amount)}</Line>
          {pages > BASE_PAGES ? (
            <Line label={t('buy.extra', { pages: pages - BASE_PAGES })}>{money(total - base.amount)}</Line>
          ) : null}
          {covered > 0 ? <Line label={t('buy.gift')}>{`−${money(covered)}`}</Line> : null}
          <View className="h-px bg-base-300" />
          <Line label={t('buy.due')} strong>
            {money(due)}
          </Line>
          <Text variant="bodySm" muted>
            {due > 0 ? t('buy.vatAmount', { vat: money(Math.round(due / 5)) }) : t('buy.vat')}
          </Text>
        </View>
      </ScrollView>

      <View className="gap-3 border-t border-base-300 px-4 pt-4" style={{ paddingBottom: insets.bottom + 16 }}>
        {error ? <Alert message={t(error)} /> : null}
        {blocked ? (
          <Alert message={t(Platform.OS === 'ios' ? 'mobile.buy.update' : 'mobile.buy.unavailable')} />
        ) : (
          <>
            <Text variant="bodySm" muted>
              {t('buy.waiver')}
            </Text>
            <Pressable accessibilityRole="link" onPress={() => setTerms(true)} className="min-h-11 justify-center">
              <Text variant="bodySm" className="underline">
                {t('buy.waiverLink')}
              </Text>
            </Pressable>
            <Button
              label={due > 0 ? t('buy.pay', { amount: money(due) }) : t('buy.useGift')}
              loading={busy || (due > 0 && allowed === null)}
              onPress={() => void pay({ pages, useCredit, due })}
            />
          </>
        )}
      </View>
      <LegalSheet doc={terms ? 'terms' : null} section="withdrawal" onClose={() => setTerms(false)} />
    </View>
  );
}

function Line({ label, strong = false, children }: { label: string; strong?: boolean; children: ReactNode }) {
  const weight = strong ? 'font-sans-bold' : '';
  return (
    <View className="flex-row justify-between gap-3">
      <Text className={`flex-1 ${weight}`}>{label}</Text>
      <Text className={weight}>{children}</Text>
    </View>
  );
}
```

`mobile.buy.update` vises også på en ny iPhone uden for Danmark. Det er i orden,
så længe appen kun udgives i Danmark.

- [x] **4. Ruten** `app/(app)/books/[id]/buy.tsx`, og
`<Stack.Screen name="books/[id]/buy" />` efter `books/[id]/sample` i layoutet:

```tsx
import { useLocalSearchParams } from 'expo-router';
import { BuyScreen } from '../../../../features/buy/buy-screen';

// Købet i appen (features/buy).
export default function Buy() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <BuyScreen key={id} id={id} />;
}
```

- [x] **5. Fjern købet på web fra smagsprøven**
  - `use-buy.ts`: slet `usePurchase`, `WAIT_MS`, `blocked` og `onLeave`. `next`
    bliver `pause(); router.push(bookPath(id, 'buy') as Href);`.
  - `sample-screen.tsx`: slet `usePurchase` og `onLeave`, og kald
    `useBookSample(id)` uden `awaitingPayment`. Betingelsen bliver
    `if (pending || (paid && waited))`. Fjern `note` med `opensWeb` på `Dock`.
  - Ret kommentarerne i de to filer og i `paid-sheet.tsx`, der siger "på web".
  - `mobile.settings.opensWeb` bruges stadig af Indstillinger. Lad den stå.

- [x] **6. Åbn vilkårene ved fortrydelsesretten,** som på web. I
`legal-sheet.tsx` (importér `useRef`, `type ScrollViewInstance` fra
`react-native` og `type LegalSection` fra `@storvify/shared`) får `LegalSheet` `section?: LegalSection`:

```tsx
  const scroll = useRef<ScrollViewInstance>(null);
```

```tsx
          <ScrollView ref={scroll} contentContainerClassName="gap-6 px-6 pt-8 pb-6">
```

```tsx
              <View
                key={part.heading}
                className="gap-2"
                onLayout={(event) => {
                  if (part.id && part.id === section) scroll.current?.scrollTo({ y: event.nativeEvent.layout.y, animated: false });
                }}
              >
```

Løkkens variabel hedder i dag `section`; omdøb den til `part`. Brug
`<LegalSheet doc={terms ? 'terms' : null} section="withdrawal" … />` på
betalingsskærmen.

- [ ] **7. Prøv på iPhone og Android med Stripes testmiljø**
  - [ ] Kort: takken vises, og resten af bogen skrives.
  - [ ] MobilePay: samme.
  - [ ] Kort, der afvises (`4000 0000 0000 0002`): fejl i arket, prøv igen virker.
  - [ ] Luk arket: ingen fejl, og et nyt forsøg virker.
  - [ ] Gavekort, der dækker en del, og et, der dækker det hele.
  - [ ] Dræb appen i MobilePay, betal, og åbn igen: bogen er betalt.
  - [ ] Stor tekst på telefonen, mørkt tema og VoiceOver/TalkBack.

- [x] **8.** `pnpm typecheck && pnpm lint && pnpm build`. **Stop: Marc committer.**

**Status 22. dec. 2026:** Bygget. Trin 7 er prøvet i iPhone-simulatoren og
Android-emulatoren med Stripes testmiljø og en midlertidig prøveskærm med
opdigtet bog, uden login og uden vores api. iPhone: MobilePay (Stripes testside)
og tilbage til appen, afvist kort, lukket ark, delvist og fuldt gavekort vist,
manglende pris, mørkt tema med største tekst. Android: arket åbner, og en fejl
vises. Mangler: hele købet logget ind med api og webhook, køb med fuldt
gavekort, appen lukket under MobilePay, og VoiceOver og TalkBack.

Afvigelser fra koden ovenfor: teksten om fortrydelsesretten og "Betal" ruller
med i stedet for at stå fast i bunden, vilkårene har deres eget link, og en
manglende pris giver en fejl med "Prøv igen". `SUPPORT_EMAIL` er flyttet til
`legal.ts`, fordi importer i ring gjorde, at der stod "undefined" i vilkårene
om fortrydelsesret, også på web.

---

## Opgave 7: Meld salget til Google og Apple

Skal være udrullet, før det første rigtige salg i appen. Google kræver melding
inden 24 timer, Apple senest 15 dage efter månedens udgang.

**Filer:** `apps/worker/src/store-reports/` (`amounts.ts`, `jwt.ts`,
`google.ts`, `apple.ts`, `store-reports.processor.ts`,
`store-reports.module.ts`), `worker.module.ts`, `packages/shared/src/queues.ts`,
`.env.schema`, `apps/worker/.env.schema`
**Test:** `apps/worker/src/store-reports/amounts.test.ts`

- [ ] **1. Nøgler.** Læg dem i Infisical (Development og Production), rodens
`.env.schema` og workerens pick-liste, i samme ændring som koden:

| Nøgle | Hvor den kommer fra |
|---|---|
| `GOOGLE_PLAY_CLIENT_EMAIL`, `GOOGLE_PLAY_PRIVATE_KEY` | Servicekonto med retten "Manage orders and subscriptions" i Play Console |
| `APPLE_IAP_ISSUER_ID`, `APPLE_IAP_KEY_ID`, `APPLE_IAP_PRIVATE_KEY` | App Store Connect, Users and Access, Integrations |

De to private nøgler er `@sensitive`.

- [x] **2. Testen for beløbene.** En fejl her giver en forkert regning.

```ts
import { describe, expect, it } from 'vitest';
import { appleAmounts, googleAmounts } from './amounts';

describe('beløb til butikkerne', () => {
  it('249 kr. er 199,20 kr. plus 49,80 kr. i moms', () => {
    expect(googleAmounts(24900)).toEqual({ preTax: '199200000', tax: '49800000' });
    expect(appleAmounts(24900)).toEqual({ inclusive: 249000, exclusive: 199200, tax: 49800 });
  });
});
```

- [x] **3. `amounts.ts`**

```ts
// Priserne er inkl. 25 % moms, så momsen er en femtedel (som på betalingssiden).
const vat = (ore: number) => Math.round(ore / 5);

/** Google regner i milliontedele af en krone, som tekst. */
export function googleAmounts(ore: number) {
  const micros = (value: number) => String(value * 10_000);
  return { preTax: micros(ore - vat(ore)), tax: micros(vat(ore)) };
}

/** Apple regner i tusindedele af en krone. */
export function appleAmounts(ore: number) {
  return { inclusive: ore * 10, exclusive: (ore - vat(ore)) * 10, tax: vat(ore) * 10 };
}
```

- [x] **4. `jwt.ts`**

```ts
import { sign } from 'node:crypto';

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

/** Et kortlivet, signeret token til Googles (RS256) og Apples (ES256) api. */
export function signJwt(alg: 'RS256' | 'ES256', header: object, claims: object, key: string): string {
  const now = Math.floor(Date.now() / 1000);
  const body = `${encode({ alg, typ: 'JWT', ...header })}.${encode({ iat: now, exp: now + 600, ...claims })}`;
  // Infisical kan gemme linjeskift som \n.
  const pem = key.replaceAll('\\n', '\n');
  const signature = sign('sha256', Buffer.from(body), { key: pem, dsaEncoding: 'ieee-p1363' });
  return `${body}.${signature.toString('base64url')}`;
}
```

- [x] **5. `google.ts`**

```ts
import type { storeReports } from '@storvify/db';
import { ENV } from 'varlock/env';
import { googleAmounts } from './amounts';
import { signJwt } from './jwt';

type Report = typeof storeReports.$inferSelect;

const API = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/com.storvify.app/externalTransactions';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';

async function accessToken(): Promise<string> {
  const assertion = signJwt(
    'RS256',
    {},
    {
      iss: ENV.GOOGLE_PLAY_CLIENT_EMAIL,
      scope: 'https://www.googleapis.com/auth/androidpublisher',
      aud: TOKEN_URL,
    },
    ENV.GOOGLE_PLAY_PRIVATE_KEY,
  );
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
  });
  if (!response.ok) throw new Error(`Google login: ${response.status}`);
  return ((await response.json()) as { access_token: string }).access_token;
}

export async function sendToGoogle(report: Report): Promise<void> {
  const { preTax, tax } = googleAmounts(report.amount);
  const currency = report.currency.toUpperCase();
  const refund = report.kind === 'refund';
  const url = refund ? `${API}/${report.purchaseId}:refund` : `${API}?externalTransactionId=${report.id}`;
  const body = refund
    ? {
        refundTime: report.occurredAt.toISOString(),
        // Også ved en fuld refusion, så flere delvise kan lægges sammen.
        partialRefund: { refundId: report.id, refundPreTaxAmount: { priceMicros: preTax, currency } },
      }
    : {
        originalPreTaxAmount: { priceMicros: preTax, currency },
        originalTaxAmount: { priceMicros: tax, currency },
        transactionTime: report.occurredAt.toISOString(),
        oneTimeTransaction: { externalTransactionToken: report.token },
        userTaxAddress: { regionCode: 'DK' },
      };
  const response = await fetch(url, {
    method: 'POST',
    headers: { authorization: `Bearer ${await accessToken()}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  // 409: meldt i et tidligere forsøg, hvor svaret gik tabt.
  if (!response.ok && response.status !== 409) {
    throw new Error(`Google ${response.status}: ${(await response.text()).slice(0, 500)}`);
  }
}
```

- [x] **6. `apple.ts`**

```ts
import type { storeReports } from '@storvify/db';
import { ENV } from 'varlock/env';
import { appleAmounts } from './amounts';
import { signJwt } from './jwt';

type Report = typeof storeReports.$inferSelect;

/** Kvitteringen er base64url-kodet JSON. Id'et i den er det, Apple vil have. */
export function externalPurchaseId(token: string): string {
  const decoded = JSON.parse(Buffer.from(token, 'base64url').toString()) as { externalPurchaseId?: string };
  if (!decoded.externalPurchaseId) throw new Error('Apple token without externalPurchaseId');
  return decoded.externalPurchaseId;
}

function lineItem(report: Report) {
  const { inclusive, exclusive, tax } = appleAmounts(report.amount);
  const currency = report.currency.toUpperCase();
  return {
    lineItemId: report.id,
    creationDate: report.occurredAt.getTime(),
    ...(report.kind === 'refund'
      ? { eventType: 'REFUND', referenceLineItemId: report.purchaseId }
      : { eventType: 'BUY', productType: 'ONE_TIME_BUY', productIdentifier: 'storvify.book', quantity: 1 }),
    pricingCurrency: currency,
    reportingCurrency: currency,
    amountTaxInclusive: inclusive,
    amountTaxExclusive: exclusive,
    taxAmount: tax,
    netAmountTaxExclusive: exclusive,
    taxCountry: 'DNK',
  };
}

export async function sendToApple(report: Report): Promise<void> {
  const purchase = externalPurchaseId(report.token!);
  // Kvitteringer fra TestFlight og sandkassen må kun sendes til sandkassen.
  const host = purchase.startsWith('SANDBOX') ? 'api.storekit-sandbox.apple.com' : 'api.storekit.apple.com';
  const jwt = signJwt(
    'ES256',
    { kid: ENV.APPLE_IAP_KEY_ID },
    { iss: ENV.APPLE_IAP_ISSUER_ID, aud: 'appstoreconnect-v1', bid: 'com.storvify.app' },
    ENV.APPLE_IAP_PRIVATE_KEY,
  );
  const response = await fetch(`https://${host}/externalPurchase/v1/reports`, {
    method: 'PUT',
    headers: { authorization: `Bearer ${jwt}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      requestIdentifier: report.id,
      externalPurchaseId: purchase,
      ...(report.kind === 'unused'
        ? { status: 'NO_LINE_ITEM' }
        : { status: 'LINE_ITEM', lineItems: [lineItem(report)] }),
    }),
  });
  if (!response.ok) throw new Error(`Apple ${response.status}: ${(await response.text()).slice(0, 500)}`);
}
```

- [x] **7. Jobbet.** Tilføj `storeReports: 'store-reports'` i `QUEUES`.
`store-reports.processor.ts`:

```ts
import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger, type OnModuleInit } from '@nestjs/common';
import { storeReports, type Db } from '@storvify/db';
import { QUEUES } from '@storvify/shared';
import type { Queue } from 'bullmq';
import { and, asc, eq, lte } from 'drizzle-orm';
import { DB } from '../db/db.module';
import { scheduleInProduction } from '../schedule';
import { sendToApple } from './apple';
import { sendToGoogle } from './google';

/**
 * Melder salg og refusioner i mobilappen til Apple og Google (docs/DOMAIN.md,
 * "Køb i mobilappen"). Hvert 10. minut. En melding, der fejler, bliver
 * liggende og prøves igen næste gang; den stopper ikke de andre. Til sidst
 * fejler jobbet, så Sentry giver besked.
 */
@Processor(QUEUES.storeReports)
export class StoreReportsProcessor extends WorkerHost implements OnModuleInit {
  private readonly logger = new Logger(StoreReportsProcessor.name);

  constructor(
    @Inject(DB) private readonly db: Db,
    @InjectQueue(QUEUES.storeReports) private readonly queue: Queue,
  ) {
    super();
  }

  async onModuleInit() {
    await scheduleInProduction(this.queue, 'send-store-reports', { every: 10 * 60 * 1000 });
  }

  async process(): Promise<void> {
    // Ældste først, så et salg altid er meldt før sin refusion.
    const due = await this.db
      .select()
      .from(storeReports)
      .where(and(eq(storeReports.status, 'pending'), lte(storeReports.sendAfter, new Date())))
      .orderBy(asc(storeReports.sendAfter))
      .limit(100);
    let failed = 0;
    for (const report of due) {
      try {
        await (report.store === 'google' ? sendToGoogle(report) : sendToApple(report));
        await this.db
          .update(storeReports)
          .set({ status: 'sent', sentAt: new Date(), error: null })
          .where(eq(storeReports.id, report.id));
      } catch (error) {
        failed += 1;
        this.logger.error(`Melding ${report.id} til ${report.store} fejlede: ${String(error)}`);
        await this.db.update(storeReports).set({ error: String(error) }).where(eq(storeReports.id, report.id));
      }
    }
    if (failed > 0) throw new Error(`${failed} af ${due.length} meldinger til butikkerne fejlede`);
  }
}
```

`store-reports.module.ts`, som også skal ind i `imports` i `worker.module.ts`:

```ts
import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { StoreReportsProcessor } from './store-reports.processor';

@Module({
  imports: [BullModule.registerQueue({ name: QUEUES.storeReports })],
  providers: [StoreReportsProcessor],
})
export class StoreReportsModule {}
```

- [ ] **8. Kontrollér alarmen.** Fremtving en fejl, og se, at den når Sentry
(`docs/DEPLOYMENT.md`, "Sentry"). Google giver kun 24 timer.

- [ ] **9. Prøv mod sandkasserne**
  - [ ] Google: et køb med en licenstester (faktureres ikke) og en refusion.
  - [ ] Apple, iOS 27.2 eller nyere: et køb, en refusion og et opgivet køb.
  - [ ] Bekræft hos Apple, at `netAmountTaxExclusive` skal være beløbet før
    Apples andel, som koden gør.

- [ ] **10. Den månedlige liste til Apple** for salg uden kvittering (iOS
26.2-27.1). Kør den den 1. i måneden, og send den, som Apple svarer i afklaring C:

```sql
select id, kind, occurred_at, amount / 100.0 as kr_inkl_moms, currency, purchase_id
from store_reports
where status = 'manual'
  and occurred_at >= date_trunc('month', now()) - interval '1 month'
  and occurred_at < date_trunc('month', now())
order by occurred_at;
```

- [x] **11.** Test, typecheck og build. **Stop: Marc committer.**

**Status 22. dec. 2026:** Bygget. Koden i `apps/worker/src/store-reports/` er
den gældende. Den afviger fra planen her:

- De fem nøgler er valgfri i `.env.schema`, for de findes først, når Google og
  Apple har godkendt os, og ellers kunne workeren ikke starte. Mangler de, når et
  salg skal meldes, bliver meldingen liggende, og jobbet fejler.
- En delvis refusion regnes ud fra det, der er meldt i forvejen, så Apples
  nettobeløb og flere skæve refusioner går op. Den sidste sendes til Google som
  fuld refusion, for en delvis skal være mindre end resten.
- Går svaret tabt, afviser butikken næste forsøg som en dublet. Jobbet slår
  derfor meldingen op, før det kalder det en fejl.

Prøvet med en midlertidig test mod en database i processen og efterligninger af
Google og Apple. Trin 8 kræver produktion. Trin 1 og 9 venter på nøglerne og
godkendelserne. Trin 10 er den månedlige opgave, når salget er i gang.

---

## Opgave 8: Regnskab og dokumentation

- [x] **1. Overskuddet i admin** (`costs.service.ts`) trækker kun Stripes gebyr
fra. Tilføj `STORE_FEE = 0.1` i `packages/shared/src/costs.ts`, og træk den fra
`net` for ordrer med `store`. Regn af beløbet inkl. moms, til Apple har svaret på
afklaring C4, så tallet ikke er for pænt. Udvid den eksisterende test i
`costs.test.ts` med en ordre fra `apple`.
- [x] **2. `docs/DOMAIN.md`:** nyt afsnit "Køb i mobilappen" med beslutningerne i
afsnit 1, forløbet i afsnit 2 og meldingen til butikkerne. Ret "Refusion", som
siger, at købet altid har en session.
- [x] **3. `docs/RETENTION.md`:** `orders` har nu butikkens kvittering,
`store_reports` er ny og overlever bogen, Apple og Google modtager beløb, moms,
tidspunkt og kvittering (intet navn, ingen mail, intet fra bogen), og Stripes
SDK kører i mobilappen. Beslut, hvor længe `store_reports` gemmes.
- [x] **4. `docs/DEPLOYMENT.md`:** Stripe-nøglens nye ret, de to webhook-hændelser
(også i `stripe listen`), de fem nøgler og Apples tilladelse.
- [x] **5. `PROJECT.md`:** reglen om Stripe.js nævner kun web. Tilføj, at
mobilappen bruger Stripes SDK på betalingsskærmen.
- [ ] **6.** Opdatér privatlivspolitikken og butikkernes skemaer om data (køb og
betaling). Luk #39. **Stop: Marc committer.**

**Status 22. dec. 2026:** Trin 1-5 er færdige. Butikkens andel regnes af
det, der er tilbage efter refusioner. `store_reports` bevares som ordrerne og
slettes ikke automatisk (besluttet af Marc). I trin 6 er
privatlivspolitikken opdateret (ikke juridisk tjekket). Marc mangler at
udfylde butikkernes skemaer og lukke #39.

---

## Opgave 9: Apple Pay (kun hvis Apple siger ja)

- [ ] **1.** Opret `merchant.com.storvify.app` i Apple Developer, og lav
certifikatet med Stripes anmodning (Stripe, Settings, Payment methods, Apple Pay,
iOS certificates).
- [ ] **2.** Sæt `merchantIdentifier: 'merchant.com.storvify.app'` i Stripes
plugin og på `StripeProvider`, og tilføj `applePay: { merchantCountryCode: 'DK' }`
i `initPaymentSheet`.
- [ ] **3.** Nyt build. Prøv et køb og en annullering på en iPhone med et kort i
Wallet.

---

## Udrulning

1. **Api, worker og migration først** (opgave 2, 3, 4 og 7). Gamle apps mærker
   intet.
2. **Hæv `version` i `app.config.ts`.** Ny native kode kræver et nyt build og kan
   ikke sendes som OTA-opdatering.
3. **TestFlight og Googles interne test:** ét rigtigt køb med MobilePay og ét med
   kort pr. platform, begge refunderet bagefter. Tjek, at begge salg er `sent`
   eller `manual` i `store_reports`.
4. **Butikkerne:** kun Danmark. Nævn Stripe i Apples "Review notes". App
   Store-siden må ikke nævne den alternative betaling.
5. **Første uge:** tjek dagligt, at ingen rækker i `store_reports` er `pending` i
   mere end en time.

**Fortryd:** købsknappen sidder i appen, så en fejl rettes hurtigst med en
OTA-opdatering, der skjuler den. Api'ens nye rute kan blive liggende.

## Rækkefølge

```
Afklaring A-I (Marc) ───────────────┐
Opgave 1 (prøven) → 2 → 3 → 4 ──────┼→ 7 → 8 → udgivelse → 9
                     └→ 5 → 6 ──────┘
```

Opgave 1 først, fordi resten afhænger af, at MobilePay skifter rigtigt.

## Risici

| Risiko | Hvad vi gør |
|---|---|
| MobilePay skifter ikke rigtigt fra Stripes ark | Prøves først (opgave 1) |
| Apple siger nej eller er længe om svaret | Android kan udgives først. iPhone venter |
| Mange kunder har en gammel iPhone | Spørg Apple (C3). Mål andelen, før det bliver et problem |
| Køb åbent på web og i appen på samme tid | Et køb på web uden gavekort stoppes ikke af appen. Sker det, refunderes det ene |
| MobilePay skifter navn til Vipps 12. januar 2027 | Stripes ark viser selv navnet. Skriv det ikke i vores egne tekster |
| Apples regler ændres igen | Tilladelse, besked og melding ligger hver for sig og kan skiftes alene |

## Kilder (læst 22. dec. 2026)

- [Apple: betaling i EU](https://developer.apple.com/support/payment-options-on-the-app-store-in-the-eu/)
- [Apple: kvitteringer for køb uden om App Store](https://developer.apple.com/documentation/storekit/receiving-and-decoding-external-purchase-tokens)
- [Apple: External Purchase Server API](https://developer.apple.com/documentation/externalpurchaseserverapi)
- [Google: alternativ betaling i EØS](https://support.google.com/googleplay/android-developer/answer/12348241)
- [Google: kald i appen](https://developer.android.com/google/play/billing/alternative/alternative-billing-without-user-choice-in-app)
- [Google: melding fra serveren](https://developer.android.com/google/play/billing/outside-gpb-backend)
- [Stripe: betaling i React Native](https://docs.stripe.com/payments/accept-a-payment?payment-ui=mobile&platform=react-native)
- [Stripe: MobilePay](https://docs.stripe.com/payments/mobilepay)
- [Vipps MobilePay: skift mellem apps](https://developer.vippsmobilepay.com/docs/knowledge-base/app-flow/)
