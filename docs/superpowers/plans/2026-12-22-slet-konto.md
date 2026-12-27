# Slet konto: byggeplan

> **For den, der bygger (også Claude):** brug `superpowers:executing-plans`, og
> tag én opgave ad gangen. Trinene har flueben (`- [ ]`). **Claude committer
> aldrig** (PROJECT.md): hver opgave slutter med et stop, hvor Marc committer.
> Arbejd på `develop`, ingen worktrees.

**Mål:** En bruger kan slette sin konto i app og web, fortryde i 30 dage, og
købene bevares altid uden navn.

**Løsning:** En lukket konto får `profiles.closed_at`, og dens bøger får samme
tidspunkt i `deleted_at`, så de findes af den oprydning, der allerede er bygget.
Al logik i databasen ligger i én fil i `packages/db`, som api og worker deler.
Ordrerne løsnes fra bog og bruger, før noget andet bygges.

**Teknik:** Drizzle, NestJS, BullMQ, Supabase Auth, React, Expo, vitest med PGlite.

**Spec:** `docs/superpowers/specs/2026-12-22-slet-konto-design.md`

## Regler for alle opgaver

- Udvikling og produktion deler database. **Vis SQL'en til Marc, og få et ja, før
  `pnpm migrate` køres** (`packages/db/CLAUDE.md`).
- Ingen test må slette en rigtig konto. Brug PGlite, og i appen kun en testkonto,
  Marc har lavet til formålet.
- Al tekst til brugeren ligger i da/en-filer. Mails til brugere linker til
  `MAIL_APP_URL`, aldrig `ENV.APP_URL`.
- Logs indeholder kun id'er og tal.
- Alle ikoner kommer fra appens egen `icons.tsx`.
- Efter hver opgave: `pnpm typecheck && pnpm lint` og de nævnte tests.

## Filer

| Fil | Ansvar |
|---|---|
| `packages/db/src/closed-accounts.ts` (ny) | Luk, genåbn, slet udløbne bøger, find udløbne konti |
| `packages/shared/src/account.ts` (ny) | Fristen, datoen og skemaerne |
| `apps/api/src/profiles/account.service.ts` (ny) | Lukker og genåbner, lægger mailjobbet i kø |
| `apps/api/src/profiles/apple-revoke.ts` (ny) | Trækker Apple-adgangen tilbage |
| `apps/api/src/orders/admin-orders.*` (ny) | Listen over alle køb til admin |
| `apps/worker/src/mail/account-mail-content.ts` (ny) | De tre mails |
| `apps/worker/src/retention/account-retention.ts` (ny) | Mails, påmindelse og endelig sletning |

---

## Opgave 1: Ordrer overlever bogen og kontoen

Kan udrulles alene og bør gøre det først: i dag forsvinder et køb 30 dage efter,
at bogen er slettet.

**Filer:** `packages/db/src/schema/orders.ts`, `packages/db/src/schema/refunds.ts`
(kommentar), `packages/db/src/closed-accounts.ts` (ny), `packages/db/src/index.ts`,
`apps/worker/src/retention/retention.processor.ts`,
`apps/worker/src/orders/orders.processor.ts`, `apps/api/src/orders/orders.service.ts`,
`apps/api/src/customers/customers.service.ts`, `apps/api/src/refunds/refunds.service.ts`,
`apps/api/src/metrics/metrics.service.ts`, `apps/api/src/sample/sample.service.ts`,
`apps/app/src/pages/orders/orders.tsx`, `order-detail.tsx`
**Test:** `apps/api/src/orders/orders-kept.test.ts` (ny)

**Giver videre:** `deleteExpiredBooks(db: Db, cutoff: Date): Promise<number>`,
`orders.template`, `orders.bookId | null`, `orders.userId | null`

- [x] **1. Skriv testen.** Kopiér opsætningen (`beforeEach` med PGlite) fra
  `apps/api/src/refunds/refunds.test.ts`.

```ts
it('et betalt køb og dets refusion bliver, når bogen og kontoen slettes', async () => {
  const deletedAt = new Date('2026-01-01T00:00:00Z');
  const [book] = await db.insert(books)
    .values({ creatorId: BUYER, title: 'Mormors gård', template: 'life-story', language: 'da', deletedAt })
    .returning();
  const [paid] = await db.insert(orders)
    .values({ bookId: book!.id, userId: BUYER, template: 'life-story', amount: 24900, currency: 'dkk', paidAt: deletedAt })
    .returning();
  await db.insert(orders).values({ bookId: book!.id, userId: BUYER, template: 'life-story' });
  await db.insert(refunds).values({
    orderId: paid!.id, amount: 24900, currency: 'dkk', reason: 'other', note: 'test', status: 'succeeded',
  });

  expect(await deleteExpiredBooks(db, new Date('2026-02-01T00:00:00Z'))).toBe(1);
  await db.execute(sql`delete from auth.users where id = ${BUYER}`);

  const left = await db.select().from(orders);
  expect(left).toHaveLength(1);
  expect(left[0]).toMatchObject({ id: paid!.id, number: paid!.number, amount: 24900, bookId: null, userId: null, template: 'life-story' });
  expect(await db.select().from(refunds)).toHaveLength(1);
});
```

  Og reserveret kredit skal tilbage, når et ubetalt køb slettes:

```ts
it('kredit, der var reserveret til et ubetalt køb, kommer tilbage', async () => {
  const deletedAt = new Date('2026-01-01T00:00:00Z');
  const [book] = await db.insert(books)
    .values({ creatorId: BUYER, title: 'A', template: 'life-story', language: 'da', deletedAt })
    .returning();
  const [unpaid] = await db.insert(orders).values({ bookId: book!.id, userId: BUYER, template: 'life-story' }).returning();
  const [grant] = await db.insert(creditEntries)
    .values({ userId: BUYER, amount: 24900, currency: 'dkk', expiresOn: '2029-01-01' })
    .returning();
  await db.insert(creditEntries).values({ userId: BUYER, amount: -24900, currency: 'dkk', grantId: grant!.id, orderId: unpaid!.id });

  await deleteExpiredBooks(db, new Date('2026-02-01T00:00:00Z'));
  expect((await db.select().from(creditEntries)).map((entry) => entry.amount)).toEqual([24900]);
});
```

- [x] **2. Kør den:** `pnpm --filter @storvify/api exec vitest run src/orders`.
  Forventet: fejler, fordi `deleteExpiredBooks` ikke findes.

- [x] **3. Skemaet i `orders.ts`:**

```ts
  // Null, når bogen er slettet helt. Købet bevares altid (docs/RETENTION.md).
  bookId: uuid().references(() => books.id, { onDelete: 'set null' }),
  // Null, når kontoen er slettet. Admin viser så "Slettet bruger".
  userId: uuid().references(() => profiles.id, { onDelete: 'set null' }),
  // Bogtypen, så købet kan beskrives uden bogen. Null for køb fra før kolonnen,
  // hvis bogen var væk.
  template: text(),
```

  Ret kommentaren i `refunds.ts`: refusionen følger købet, som ikke slettes.

- [x] **4. `packages/db/src/closed-accounts.ts`,** og eksportér den fra `index.ts`:

```ts
import { and, inArray, isNull, lt } from 'drizzle-orm';
import type { Db } from './client';
import { books, creditEntries, orders } from './schema';

/**
 * Sletter de bøger helt, der blev slettet før `cutoff`. Betalte køb bevares med
 * book_id null; et køb, der aldrig blev betalt, følger bogen. Bogens filer skal
 * være slettet først, for cascade tager kun rækkerne.
 */
export async function deleteExpiredBooks(db: Db, cutoff: Date): Promise<number> {
  return db.transaction(async (tx) => {
    const expired = tx.select({ id: books.id }).from(books).where(lt(books.deletedAt, cutoff));
    const unpaid = and(isNull(orders.paidAt), inArray(orders.bookId, expired));
    // Reserveret kredit først: uden købet kan den ikke findes og gives tilbage.
    await tx.delete(creditEntries).where(
      and(lt(creditEntries.amount, 0), inArray(creditEntries.orderId, tx.select({ id: orders.id }).from(orders).where(unpaid))),
    );
    await tx.delete(orders).where(unpaid);
    const gone = await tx.delete(books).where(lt(books.deletedAt, cutoff)).returning({ id: books.id });
    return gone.length;
  });
}
```

  I `purgeDeletedBooks` erstatter kaldet `this.db.delete(books)…`:

```ts
    const purged = await deleteExpiredBooks(this.db, cutoff);
    if (purged > 0) this.logger.log(`Purged ${purged} deleted books`);
```

- [x] **5. Ret de steder, typecheck peger på:**

| Sted | Ændring |
|---|---|
| `sample.service.ts`, `insert(orders)` | `template: book.template` med i `values` |
| `sample.service.ts`, webhooken (2 steder) | `if (order.bookId && order.userId) await this.markBookPaid(…)`, ellers `this.logger.error(\`Order ${order.id} was paid after its book was deleted\`)`. `afterPaid` kun, når `bookId` findes |
| `orders.processor.ts` | `if (!row?.userId \|\| !row.bookId) return;` |
| `orders.service.ts` | `leftJoin(books…)`, `book: { id: deletedAt ? null : order.bookId, title: title ?? '' }` |
| `customers.service.ts`, `purchases` | `leftJoin(books…)`, `title: title ?? ''` |
| `refunds.service.ts`, `afterSucceeded` | Bogen låses kun, når `purchase.bookId` findes; `releaseCredit` kører altid |
| `metrics.service.ts`, `payingCustomers` | `coalesce(${orders.userId}::text, ${orders.id}::text)`, så slettede kunder ikke tælles som én |

  I `orders.tsx` og `order-detail.tsx` vises `t('orders.deletedBook')`, når
  titlen er tom. Tekster: `"orders.deletedBook": "Slettet bog"` / `"Deleted book"`.

- [x] **6. Migrationer.** Kørt 22. dec. 2026 som `0096_keep_orders` og `0097_order_template`. `pnpm --filter @storvify/db generate --name=keep_orders`,
  og derefter en håndskrevet (`drizzle-kit generate --custom --name=order_template`):

```sql
update orders set template = books.template from books where books.id = orders.book_id;
```

  **Stop: vis begge filer til Marc, og vent på et ja, før de køres.**

- [x] **7.** Kør testen igen og hele api'ens testsuite:
  `pnpm --filter @storvify/api test`. Forventet: grøn.

- [x] **8. Dokumentation:** rækkerne "Køb", "Refusioner" og "Slettet bog" i
  `docs/RETENTION.md`, og "Sletning af en bog" i `docs/DOMAIN.md`.
  **Stop: Marc committer.**

---

## Opgave 2: Alle ordrer i admin

**Filer:** `packages/shared/src/admin-orders.ts` (ny) og `index.ts`,
`apps/api/src/orders/admin-orders.controller.ts` og `admin-orders.service.ts`
(nye), `orders.module.ts`, `packages/api-client/src/client.ts` og `hooks.tsx`,
`apps/admin/src/routes/orders.tsx` (ny), `router.tsx`, `lib/paths.ts`,
`components/users-header.tsx`, `i18n/da.json`, `i18n/en.json`
**Test:** `apps/api/src/orders/orders-kept.test.ts`

**Bruger:** `orders.template`, null i `bookId` og `userId` (opgave 1)
**Giver videre:** `GET /admin/orders?q=&offset=` → `AdminOrderList`

- [x] **1. Skemaet:**

```ts
import { z } from 'zod';

/** Alle betalte køb til admin, også fra slettede konti. q er et ordrenummer. */
export const AdminOrderFilterSchema = z.object({
  q: z.string().trim().max(20).optional(),
  offset: z.coerce.number().int().min(0).default(0),
});
export type AdminOrderFilter = z.infer<typeof AdminOrderFilterSchema>;

export const AdminOrderSchema = z.object({
  id: z.uuid(),
  kind: z.enum(['book', 'gift']),
  number: z.number(),
  paidAt: z.string(),
  amount: z.number().nullable(),
  currency: z.string().nullable(),
  paymentMethod: z.string().nullable(),
  // Sum af gennemførte refusioner i øre.
  refunded: z.number(),
  // Bogtypen; null for et gavekort.
  template: z.string().nullable(),
  // Null: kontoen er slettet, eller gavekortet blev købt uden konto.
  customer: z.object({ id: z.uuid(), name: z.string().nullable(), email: z.string().nullable() }).nullable(),
});
export type AdminOrder = z.infer<typeof AdminOrderSchema>;

export const AdminOrderListSchema = z.object({ items: z.array(AdminOrderSchema), total: z.number() });
export type AdminOrderList = z.infer<typeof AdminOrderListSchema>;
```

- [x] **2. Testen:**

```ts
it('admin ser et køb fra en slettet konto uden kunde', async () => {
  await db.insert(orders).values({ template: 'life-story', amount: 24900, currency: 'dkk', paidAt: new Date() });
  const { items, total } = await new AdminOrdersService(db).list({ offset: 0 });
  expect(total).toBe(1);
  expect(items[0]).toMatchObject({ kind: 'book', template: 'life-story', amount: 24900, customer: null });
});
```

- [x] **3. Servicen.** Én forespørgsel over begge tabeller, så sidetallene passer:

```ts
@Injectable()
export class AdminOrdersService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async list({ q, offset }: AdminOrderFilter): Promise<AdminOrderList> {
    // "SV-1042", "#1042" og "1042" finder det samme nummer.
    const digits = q?.replace(/\D/g, '');
    const number = digits ? Number(digits) : null;
    if (q && (!number || number > 2_147_483_647)) return { items: [], total: 0 };
    const all = sql`(
      select id, 'book' as kind, number, paid_at, amount, currency, payment_method, template, user_id as customer_id
      from ${orders} where paid_at is not null
      union all
      select id, 'gift', number, paid_at, amount, currency, payment_method, null, purchaser_id
      from ${giftCards} where paid_at is not null and issue_reason is null
    ) o`;
    const where = number ? sql`o.number = ${number}` : undefined;
    const [rows, [total]] = await Promise.all([
      this.db
        .select({
          id: sql<string>`o.id`,
          kind: sql<'book' | 'gift'>`o.kind`,
          number: sql<number>`o.number`,
          paidAt: sql<string | Date>`o.paid_at`,
          amount: sql<number | null>`o.amount`,
          currency: sql<string | null>`o.currency`,
          paymentMethod: sql<string | null>`o.payment_method`,
          template: sql<string | null>`o.template`,
          customerId: sql<string | null>`o.customer_id`,
          name: sql<string | null>`(select p.name from profiles p where p.id = o.customer_id)`,
          email: sql<string | null>`(select u.email from auth.users u where u.id = o.customer_id)`,
          refunded: sql<number>`coalesce((select sum(r.amount) from refunds r
            where r.status = 'succeeded' and (r.order_id = o.id or r.gift_card_id = o.id)), 0)::int`,
        })
        .from(all)
        .where(where)
        .orderBy(sql`o.paid_at desc`)
        .limit(ADMIN_PAGE_SIZE)
        .offset(offset),
      this.db.select({ count: sql<number>`count(*)::int` }).from(all).where(where),
    ]);
    return {
      items: rows.map(({ customerId, name, email, paidAt, ...row }) => ({
        ...row,
        paidAt: new Date(paidAt).toISOString(),
        customer: customerId ? { id: customerId, name, email } : null,
      })),
      total: total?.count ?? 0,
    };
  }
}
```

  Brug `select().from(all)` og ikke `db.execute`: PGlite og postgres.js svarer
  forskelligt på `execute`, så testen ville ikke ligne drift.

- [x] **4. Controlleren:** `@Controller('admin/orders')` med
  `@UseGuards(AuthGuard, StaffGuard)` og én `@Get()` med
  `new ZodValidationPipe(AdminOrderFilterSchema)`, som `RefundsController`.

- [x] **5. Klienten:** `admin.orders.list(filter)` →
  `request(AdminOrderListSchema, \`/admin/orders${query(filter)}\`)`,
  `queryKeys.admin.orders(filter)` og `useAdminOrders(filter)`, som
  `useAdminRefunds`.

- [x] **6. Siden** på `paths.orders = '/users/orders'` med `UsersHeader`, et
  søgefelt til ordrenummeret, en tabel og `Pager`. Kolonner: ordrenummer
  (`formatOrderNumber`), dato, kunde, køb, beløb og refunderet. Kunden er et link
  til `paths.user(id)`. Uden kunde står der `t('orders.deletedUser')` for en bog
  og `t('orders.noAccount')` for et gavekort. Fanen "Ordrer" kommer efter
  "Brugere" i `UsersHeader`.

| Nøgle | da | en |
|---|---|---|
| `users.tab.orders` | Ordrer | Orders |
| `orders.lead` | Alle betalte køb. De bevares, også når kunden sletter sin konto. | All paid purchases. They are kept, even when the customer deletes their account. |
| `orders.search` | Søg på ordrenummer | Search by order number |
| `orders.deletedUser` | Slettet bruger | Deleted user |
| `orders.noAccount` | Ingen konto | No account |
| `orders.refunded` | Refunderet | Refunded |
| `orders.empty` | Ingen ordrer | No orders |

- [x] **7.** Tjek siden i browseren med en falsk api-klient. **Stop: Marc committer.**

---

## Opgave 3: Luk og genåbn i databasen og api'en

**Filer:** `packages/db/src/schema/profiles.ts`, `packages/db/src/closed-accounts.ts`,
`packages/shared/src/account.ts` (ny), `profile.ts`, `queues.ts`, `index.ts`,
`apps/api/src/common/auth.guard.ts`, `apps/api/src/profiles/account.service.ts`
(ny), `profiles.controller.ts`, `profiles.service.ts`, `profiles.module.ts`,
`apps/api/src/books/books.service.ts`, `packages/api-client/src/client.ts` og `hooks.tsx`
**Test:** `apps/api/src/profiles/account.test.ts` (ny),
`apps/api/src/common/auth.guard.test.ts` (ny)

**Giver videre:** `closeAccount(db, userId, now)`, `reopenAccount(db, userId, cutoff)`,
`Profile.closedAt`, `POST /me/close`, `POST /me/reopen`,
`JOB_NAMES.accountClosed`, `useCloseAccount(userId)`, `useReopenAccount(userId)`

- [x] **1. `packages/shared/src/account.ts`:**

```ts
import { z } from 'zod';
import { DELETED_BOOK_PURGE_DAYS } from './book';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Så længe kan en lukket konto åbnes igen. Bøgerne slettes efter samme frist. */
export const ACCOUNT_REOPEN_DAYS = DELETED_BOOK_PURGE_DAYS;
/** Påmindelsen sendes så mange dage før kontoen slettes. */
export const ACCOUNT_REMINDER_DAYS = 7;

/** Dagen, hvor en konto lukket på `closedAt` slettes. */
export const accountDeletionDate = (closedAt: string | Date): Date =>
  new Date(new Date(closedAt).getTime() + ACCOUNT_REOPEN_DAYS * DAY_MS);

/** Konti lukket før det her tidspunkt skal slettes. */
export const accountCutoff = (now = new Date()): Date =>
  new Date(now.getTime() - ACCOUNT_REOPEN_DAYS * DAY_MS);

/** appleCode: ny kode fra Apple på iPhone, så adgangen kan trækkes tilbage. */
export const CloseAccountSchema = z.object({ appleCode: z.string().max(2000).optional() });
export type CloseAccount = z.infer<typeof CloseAccountSchema>;

/** retention-køen: mails, når en konto er lukket. Kun id'er. */
export const AccountClosedJobSchema = z.object({
  userId: z.uuid(),
  // Færdige bøger, som familien kunne se.
  sharedBookIds: z.array(z.uuid()),
});
export type AccountClosedJob = z.infer<typeof AccountClosedJobSchema>;
```

  I `ProfileSchema`: `closedAt: z.string().nullable().default(null)`. I
  `JOB_NAMES`: `accountClosed: 'account-closed'`.

- [x] **2. Kolonnerne i `profiles`** (begge nullable, så det er en ren udvidelse):

```ts
    // Brugeren har slettet sin konto. Den kan åbnes igen i ACCOUNT_REOPEN_DAYS;
    // derefter sletter workeren den helt.
    closedAt: timestamp({ withTimezone: true }),
    // Hvornår påmindelsen om sletningen blev sendt.
    closeReminderAt: timestamp({ withTimezone: true }),
```

- [x] **3. Testene:**

```ts
it('genåbning giver bøgerne tilbage, men ikke en bog, brugeren selv slettede før', async () => {
  const before = new Date('2026-05-01T10:00:00Z');
  const [kept] = await db.insert(books).values({ creatorId: USER, title: 'A', template: 'free', language: 'da' }).returning();
  const [gone] = await db.insert(books).values({ creatorId: USER, title: 'B', template: 'free', language: 'da', deletedAt: before }).returning();

  await closeAccount(db, USER, new Date('2026-05-10T10:00:00Z'));
  expect((await db.select().from(books)).every((b) => b.deletedAt)).toBe(true);

  expect(await reopenAccount(db, USER, new Date('2026-05-01T00:00:00Z'))).toBe(true);
  const after = new Map((await db.select().from(books)).map((b) => [b.id, b.deletedAt]));
  expect(after.get(kept!.id)).toBeNull();
  expect(after.get(gone!.id)).toEqual(before);
});

it('en konto kan ikke genåbnes efter fristen', async () => {
  await closeAccount(db, USER, new Date('2026-05-10T10:00:00Z'));
  expect(await reopenAccount(db, USER, new Date('2026-05-11T00:00:00Z'))).toBe(false);
});
```

  I `auth.guard.test.ts` mockes `@supabase/supabase-js`, så `getClaims` svarer
  med brugeren og sessionen, og databasen er PGlite med en lukket profil:

```ts
it('en lukket konto kan kun bruge de ruter, der er åbne for den', async () => {
  await expect(guard.canActivate(context(closedRoute))).rejects.toBeInstanceOf(ForbiddenException);
  await expect(guard.canActivate(context(openRoute))).resolves.toBe(true);
});
```

  `context(handler)` giver `getHandler: () => handler`, `getClass: () => class {}`
  og en request med `authorization: 'Bearer x'`. `openRoute` er en funktion med
  `AllowClosedAccount()` på: `AllowClosedAccount()(openRoute)`.

- [x] **4. Funktionerne i `closed-accounts.ts`:**

```ts
/**
 * Lukker kontoen. Bøgerne får præcis samme tidspunkt, så genåbning kan kende dem
 * fra bøger, brugeren selv har slettet. False, hvis den allerede er lukket.
 */
export async function closeAccount(db: Db, userId: string, now: Date): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [closed] = await tx
      .update(profiles)
      .set({ closedAt: now, closeReminderAt: null })
      .where(and(eq(profiles.id, userId), isNull(profiles.closedAt)))
      .returning({ id: profiles.id });
    if (!closed) return false;
    await tx.update(books).set({ deletedAt: now }).where(and(eq(books.creatorId, userId), isNull(books.deletedAt)));
    return true;
  });
}

/** Åbner kontoen igen. False, når fristen (`cutoff`) er overskredet. */
export async function reopenAccount(db: Db, userId: string, cutoff: Date): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [profile] = await tx
      .select({ closedAt: profiles.closedAt })
      .from(profiles)
      .where(eq(profiles.id, userId))
      .for('update');
    if (!profile) return false;
    if (!profile.closedAt) return true;
    if (profile.closedAt < cutoff) return false;
    await tx
      .update(books)
      .set({ deletedAt: null })
      .where(and(eq(books.creatorId, userId), eq(books.deletedAt, profile.closedAt)));
    await tx.update(profiles).set({ closedAt: null, closeReminderAt: null }).where(eq(profiles.id, userId));
    return true;
  });
}
```

- [x] **5. `AuthGuard`.** `profiles` joines på sessionsopslaget, så der ikke
  kommer en ekstra forespørgsel:

```ts
const ALLOW_CLOSED = 'allow-closed-account';
/** Ruten kan bruges, selv om kontoen er lukket (docs/DOMAIN.md, "Sletning af konto"). */
export const AllowClosedAccount = () => SetMetadata(ALLOW_CLOSED, true);
```

```ts
  constructor(@Inject(DB) private readonly db: Db, private readonly reflector: Reflector) {}

    // i canActivate:
      .select({ id: authSessions.id, closedAt: profiles.closedAt })
      .from(authSessions)
      .leftJoin(profiles, eq(profiles.id, authSessions.userId))
    // efter tjekket af session:
    if (session.closedAt && !this.reflector.getAllAndOverride<boolean>(ALLOW_CLOSED, [context.getHandler(), context.getClass()])) {
      throw new ForbiddenException('account_closed');
    }
```

- [x] **6. `AccountService`:**

```ts
@Injectable()
export class AccountService {
  private readonly logger = new Logger(AccountService.name);

  constructor(
    @Inject(DB) private readonly db: Db,
    @InjectQueue(QUEUES.retention) private readonly queue: Queue,
    private readonly books: BooksService,
  ) {}

  async close(userId: string, role: unknown): Promise<void> {
    if (StaffRoleSchema.safeParse(role).success) throw new ForbiddenException('staff');
    // Findes, før bøgerne skjules. Familien ser kun færdige bøger, så kun dem skriver vi om.
    const sharedBookIds = await this.books.readyBookIds(userId);
    const now = new Date();
    if (!(await closeAccount(this.db, userId, now))) return;
    await this.db.delete(authSessions).where(eq(authSessions.userId, userId));
    // Kontoen er lukket, også hvis køen ikke svarer; så mangler kun mailen.
    try {
      await enqueue(this.queue.add(JOB_NAMES.accountClosed, { userId, sharedBookIds } satisfies AccountClosedJob, {
        jobId: `account-closed-${userId}-${now.getTime()}`,
      }));
    } catch (error) {
      this.logger.error(`No mail about the closed account ${userId}: ${(error as Error).message}`);
    }
  }

  async reopen(userId: string): Promise<void> {
    if (!(await reopenAccount(this.db, userId, accountCutoff()))) throw new GoneException();
  }
}
```

  I `BooksService`:

```ts
  /** Brugerens egne færdige bøger, som familien kan se. */
  async readyBookIds(userId: string): Promise<string[]> {
    return (await this.list(userId))
      .filter((book) => book.role === 'creator' && book.progress.stage === 'ready')
      .map((book) => book.id);
  }
```

- [x] **7. Ruterne** i `ProfilesController`, og `@AllowClosedAccount()` på `GET /me`:

```ts
  @Post('close')
  @HttpCode(204)
  close(
    @UserId() userId: string,
    @UserRole() role: unknown,
    @Body(new ZodValidationPipe(CloseAccountSchema)) _input: CloseAccount,
  ): Promise<void> {
    return this.account.close(userId, role);
  }

  @Post('reopen')
  @AllowClosedAccount()
  async reopen(@UserId() userId: string): Promise<Profile> {
    await this.account.reopen(userId);
    return this.profiles.get(userId);
  }
```

  `_input` bruges i opgave 7. `columns` i `profiles.service.ts` får
  `closedAt: profiles.closedAt`, og `toProfile` gør den til ISO-tekst.
  `ProfilesModule` importerer `BooksModule` og `QUEUES.retention`.

- [x] **8. Klienten:** `me.close(input: CloseAccount)` og `me.reopen()`.
  `useReopenAccount` lægger profilen i `queryKeys.me(userId)` og kalder
  `queryClient.invalidateQueries()`. `useCloseAccount` rører ikke cachen;
  appen logger ud bagefter.

**Ændret under bygningen:** `CloseAccountSchema`, `appleCode` og `_input` er
udeladt og kommer med i opgave 7, hvor de bruges. `ACCOUNT_REMINDER_DAYS` kommer
i opgave 4. `useCloseAccount()` tager derfor ingen parametre.

- [x] **9. Migration:** Kørt 22. dec. 2026 som `0098_close_account`. **Stop: vis SQL'en til
  Marc, og vent på et ja.** Kør derefter api'ens tests. **Stop: Marc committer.**

---

## Opgave 4: Mails, påmindelse og endelig sletning

**Filer:** `packages/db/src/closed-accounts.ts`,
`apps/worker/src/mail/account-mail-content.ts` (ny), `mail/i18n/da.json`, `en.json`,
`apps/worker/src/retention/account-retention.ts` (ny), `retention.processor.ts`
**Test:** `apps/api/src/profiles/account.test.ts` (workeren har ingen testdatabase)

**Bruger:** `closeAccount`, `deleteExpiredBooks`, `AccountClosedJobSchema`
**Giver videre:** `expiredAccounts(db, cutoff): Promise<string[]>`,
`accountsToRemind(db, before)`

- [x] **1. Testen for det, der ikke må gå galt:**

```ts
it('kun lukkede konti efter fristen og uden bøger kan slettes', async () => {
  await db.insert(books).values({ creatorId: USER, title: 'A', template: 'free', language: 'da' });
  await closeAccount(db, USER, new Date('2026-05-10T10:00:00Z'));
  await closeAccount(db, OTHER, new Date('2026-05-20T10:00:00Z'));
  const cutoff = new Date('2026-05-15T00:00:00Z');

  expect(await expiredAccounts(db, cutoff)).toEqual([]);
  await deleteExpiredBooks(db, cutoff);
  expect(await expiredAccounts(db, cutoff)).toEqual([USER]);
});
```

- [x] **2. Forespørgslerne i `closed-accounts.ts`:**

```ts
/** Lukkede konti, hvis frist er gået, og hvis bøger er slettet helt. */
export async function expiredAccounts(db: Db, cutoff: Date): Promise<string[]> {
  const rows = await db
    .select({ id: profiles.id })
    .from(profiles)
    .where(and(
      lt(profiles.closedAt, cutoff),
      notExists(db.select({ id: books.id }).from(books).where(eq(books.creatorId, profiles.id))),
    ));
  return rows.map((row) => row.id);
}

/** Konti lukket før `before`, der ikke har fået påmindelsen. */
export function accountsToRemind(db: Db, before: Date) {
  return db
    .select({ id: profiles.id, name: profiles.name, locale: profiles.locale, closedAt: profiles.closedAt })
    .from(profiles)
    .where(and(lt(profiles.closedAt, before), isNull(profiles.closeReminderAt)));
}
```

- [x] **3. Mailene** i `account-mail-content.ts`, i samme ramme som
  `book-mail-content.ts`:

```ts
export type AccountMail = 'closed' | 'reminder' | 'family';

export function accountMailContent(
  mail: AccountMail,
  input: { locale: Locale; name: string | null; titles?: string[]; deletedOn: Date },
): { subject: string; text: string; html: string } {
  const { locale, name, titles = [], deletedOn } = input;
  const messages = MESSAGES[locale];
  const date = deletedOn.toLocaleDateString(locale === 'da' ? 'da-DK' : 'en-GB', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: TIME_ZONE,
  });
  const fill = (key: string) =>
    (messages[`account.${mail}.${key}`] ?? '')
      .replaceAll('{date}', () => date)
      .replaceAll('{name}', () => name ?? messages['account.someone']!)
      .replaceAll('{titles}', () => titles.join(', '))
      .replaceAll('{url}', () => MAIL_APP_URL);
  const t = (key: string) => escape(fill(key));
  // Familien kan ikke genåbne kontoen, så den mail har ingen knap.
  const button = mail === 'family'
    ? ''
    : `<tr><td class="sv-px" align="center" style="padding:32px 32px 0">${mailButton(MAIL_APP_URL, t('button'))}</td></tr>`;
  const html = mailDocument({
    locale,
    title: t('subject'),
    rows: `${mailHeader({ kicker: t('kicker'), title: t('title'), lead: t('lead') })}
  ${button}
  <tr><td class="sv-px" align="center" style="padding:24px 40px 32px;font:15px/1.6 ${FONT};color:${PLUM}">${t('note')}</td></tr>
  ${mailFooter(locale, t('footer'))}`,
  });
  return { subject: fill('subject'), text: fill('text'), html };
}
```

| Nøgle (`account.…`) | Dansk |
|---|---|
| `someone` | En fortæller |
| `closed.subject` | Din konto hos Storvify er lukket |
| `closed.kicker` / `closed.title` | Konto lukket / Du har til {date} |
| `closed.lead` | Dine bøger er skjult nu og slettes helt den {date}. Indtil da kan du få det hele tilbage. |
| `closed.button` / `closed.note` | Genåbn konto / Var det ikke dig? Log ind og genåbn kontoen, og skift derefter din adgangskode. |
| `closed.footer` | Du får denne mail, fordi din konto hos Storvify er lukket. |
| `closed.text` | Din konto er lukket. Alt slettes den {date}. Log ind på {url} for at genåbne den. |
| `reminder.subject` | Dine bøger slettes den {date} |
| `reminder.kicker` / `reminder.title` | Sidste chance / Dine bøger slettes snart |
| `reminder.lead` | Den {date} slettes din konto og dine bøger for altid. |
| `reminder.button` / `reminder.note` | Genåbn konto / Vil du gerne slette det hele, skal du ikke gøre noget. |
| `reminder.footer` | Du får denne mail, fordi din konto hos Storvify er lukket. |
| `reminder.text` | Din konto og dine bøger slettes den {date}. Log ind på {url} for at beholde dem. |
| `family.subject` | {name} har lukket sin konto hos Storvify |
| `family.kicker` / `family.title` | Om en bog, du har adgang til / Bogen kan ikke læses længere |
| `family.lead` | {name} har lukket sin konto. Det gælder: {titles}. |
| `family.note` | Alt slettes den {date}. Vil I beholde bogen, så tal med {name}, som kan åbne kontoen igen inden da. |
| `family.footer` | Du får denne mail, fordi {name} har delt en bog med dig. |
| `family.text` | {name} har lukket sin konto. Det gælder: {titles}. Alt slettes den {date}. |

  Skriv de samme nøgler på engelsk i `en.json`.

- [x] **4. `account-retention.ts`** med tre funktioner. Fejler én konto,
  fortsætter de andre:

```ts
export async function mailClosedAccount(db: Db, { userId, sharedBookIds }: AccountClosedJob): Promise<void> {
  const [owner] = await db
    .select({ name: profiles.name, locale: profiles.locale, closedAt: profiles.closedAt })
    .from(profiles)
    .where(eq(profiles.id, userId));
  // Genåbnet, før jobbet nåede at køre.
  if (!owner?.closedAt) return;
  const deletedOn = accountDeletionDate(owner.closedAt);
  await mailTo(userId, accountMailContent('closed', { ...owner, deletedOn }));
  if (sharedBookIds.length === 0) return;

  const family = await db
    .select({ userId: bookAccess.userId, locale: profiles.locale, title: books.title })
    .from(bookAccess)
    .innerJoin(books, eq(books.id, bookAccess.bookId))
    .innerJoin(profiles, eq(profiles.id, bookAccess.userId))
    .where(and(inArray(bookAccess.bookId, sharedBookIds), eq(bookAccess.role, 'recipient'), isNull(profiles.closedAt)));
  const people = new Map<string, { locale: Locale; titles: string[] }>();
  for (const { userId: id, locale, title } of family) {
    const person = people.get(id) ?? { locale, titles: [] };
    person.titles.push(title);
    people.set(id, person);
  }
  for (const [id, person] of people) {
    await mailTo(id, accountMailContent('family', { ...person, name: owner.name, deletedOn }));
  }
}

export async function remindClosedAccounts(db: Db): Promise<void> {
  const before = new Date(Date.now() - (ACCOUNT_REOPEN_DAYS - ACCOUNT_REMINDER_DAYS) * DAY_MS);
  for (const account of await accountsToRemind(db, before)) {
    const sent = await mailTo(account.id, accountMailContent('reminder', { ...account, deletedOn: accountDeletionDate(account.closedAt!) }));
    if (sent) await db.update(profiles).set({ closeReminderAt: new Date() }).where(eq(profiles.id, account.id));
  }
}

export async function purgeClosedAccounts(db: Db): Promise<void> {
  for (const id of await expiredAccounts(db, accountCutoff())) {
    const { error } = await supabase.auth.admin.deleteUser(id);
    if (error) logger.error(`Could not delete the account ${id}: ${error.message}`);
    else logger.log(`Deleted the account ${id}`);
  }
}

async function mailTo(userId: string, content: ReturnType<typeof accountMailContent>): Promise<boolean> {
  const { email, reason } = await userEmail(userId);
  if (!email) {
    logger.error(`No email for ${userId}: ${reason}`);
    return false;
  }
  return sendMail({ to: email, from: 'noreply', ...content });
}
```

- [x] **5. I `RetentionProcessor.process`:**

```ts
    if (job.name === JOB_NAMES.accountClosed) return mailClosedAccount(this.db, AccountClosedJobSchema.parse(job.data));
    if (job.name === PURGE_DELETED_BOOKS) {
      await remindClosedAccounts(this.db);
      await this.purgeDeletedBooks();
      // Efter bøgerne: en konto kan ikke slettes, før dens bøger er væk.
      return purgeClosedAccounts(this.db);
    }
```

  Et ukendt jobnavn ender i dag i `deleteExpiredAudio`, så `accountClosed` skal
  stå først.

- [x] **6.** Lav en forhåndsvisning af de tre mails og vis dem til Marc. Kør
  testene. **Stop: Marc committer.**

**Ændret under bygningen:** `accountsToRemind(db, cutoff, before)` springer konti
over, hvis frist er gået. Teksterne i mailene er skrevet om; de gældende står i
`mail/i18n`. Et indløst gavekort kunne bruges igen, når kontoen var slettet; det
er rettet i `gifts.service.ts` og `credits.ts`.

---

## Opgave 5: Slet og genåbn i mobilappen

**Filer:** `apps/mobile/src/components/settings/delete-account-sheet.tsx` (ny),
`components/settings/sections.tsx`, `components/account/closed-account.tsx` (ny),
`app/(app)/_layout.tsx`, `packages/shared/src/i18n/app.da.json`, `app.en.json`

**Bruger:** `useCloseAccount`, `useReopenAccount`, `Profile.closedAt`,
`accountDeletionDate`, `useMyCredit`

- [x] **1. Teksterne** (fælles for app og web). `mobile.settings.deleteAccountHint`
  og `mobile.settings.deleteAccount` udgår:

| Nøgle | da | en |
|---|---|---|
| `deleteAccount.title` | Slet konto | Delete account |
| `deleteAccount.hint` | Du kan fortryde i 30 dage. | You can undo this for 30 days. |
| `deleteAccount.lead` | Kontoen lukkes med det samme. Efter 30 dage slettes alt for altid: | The account closes right away. After 30 days, everything is deleted forever: |
| `deleteAccount.books` | Alle dine bøger, svar og optagelser | All your books, answers and recordings |
| `deleteAccount.voice` | Din stemme | Your voice |
| `deleteAccount.family` | Familiens adgang til dine bøger. De får en mail om det | Your family's access to your books. They will get an email about it |
| `deleteAccount.credit` | Din ubrugte kredit på {amount} | Your unused credit of {amount} |
| `deleteAccount.confirm` | Jeg forstår, at alt slettes efter 30 dage | I understand that everything is deleted after 30 days |
| `deleteAccount.submit` | Slet min konto | Delete my account |
| `deleteAccount.cancel` | Behold min konto | Keep my account |
| `deleteAccount.error` | Kontoen kunne ikke slettes. Prøv igen. | The account could not be deleted. Try again. |
| `closedAccount.title` | Din konto er lukket | Your account is closed |
| `closedAccount.text` | Dine bøger er gemt til den {date}. Derefter slettes alt for altid. | Your books are kept until {date}. After that, everything is deleted forever. |
| `closedAccount.reopen` | Genåbn konto | Reopen account |
| `closedAccount.gone` | Fristen er gået, så kontoen kan ikke åbnes igen. | The deadline has passed, so the account can't be reopened. |

- [x] **2. Arket** `DeleteAccountSheet({ userId, onClose })`: samme opbygning som
  `NameSheet` (Modal, `bg-overlay`, `rounded-t-box`). Listen, kreditlinjen kun
  ved kredit over 0, `Checkbox` fra `components/ui/checkbox.tsx`, og to knapper.
  "Slet min konto" er slået fra, til fluebenet er sat:

```tsx
  const close = useCloseAccount(userId);
  const [understood, setUnderstood] = useState(false);

  function submit() {
    // Sessionerne er slettet hos os, så der logges kun ud på enheden.
    close.mutate({}, { onSuccess: () => void signOut() });
  }
```

  Tjek, at `signOut` i `lib/session.ts` rydder enheden, også når serveren svarer,
  at sessionen er væk. Gør den ikke, så brug
  `supabase.auth.signOut({ scope: 'local' })`.

- [x] **3. Rækken** i `AccountRows` åbner arket med en `RowButton`.

- [x] **4. `ClosedAccount({ profile })`** er en hel skærm med logo, titel, dato,
  "Genåbn konto" og "Log ud". Svarer api'en 410, vises `closedAccount.gone`. I
  `Screens` i `_layout.tsx`, efter fejltjekket og før `isProfileComplete`:

```tsx
  // En lukket konto kan kun genåbnes eller logges ud.
  if (profile.closedAt) return <ClosedAccount profile={profile} />;
```

- [x] **5. Prøv i simulatoren med Marcs testkonto,** i lyst og mørkt tema og med
  stor tekst: slet, bliv logget ud, log ind igen, se skærmen, genåbn, og se
  bøgerne igen. **Stop: Marc committer.**

**Ændret under bygningen:** Arket bruger den fælles `Sheet` i stedet for
`NameSheet`s opbygning. Teksterne er rettet til; de gældende står i
`app.da.json`. Nye nøgler: `deleteAccount.open`, `kept`, `submitting`, `staff` og
`closedAccount.reopening`, `error`. Skærmene er set i simulatoren med opdigtede
data i lyst og mørkt tema og med stor tekst. Hele forløbet er
prøvet med testkontoen den 22. december 2026: luk, log ind og genåbn. De 4 bøger
og kreditten kom tilbage. "Din konto er lukket" fik samme dag et nyt udseende i
appen og på web (tre bogomslag, knapperne i bunden), set i lyst og mørkt tema,
men ikke med stor tekst.

---

## Opgave 6: Web og siden til Google

**Filer:** `apps/app/src/components/account/delete-account-dialog.tsx` (ny),
`apps/app/src/pages/account/settings.tsx`,
`apps/app/src/components/account/closed-account.tsx` (ny),
`apps/app/src/layout/require-profile.tsx`,
`apps/web/components/delete-account-page.tsx` (ny),
`apps/web/app/[locale]/slet-konto/page.tsx` og `delete-account/page.tsx` (nye),
`apps/web/lib/content.ts`

- [x] **1. Dialogen** med samme tekster som i opgave 5, bygget som
  `delete-book-dialog.tsx` (`btn btn-lg btn-error font-bold` til den røde knap).
  Efter succes: `supabase.auth.signOut({ scope: 'local' })`.
- [x] **2. Rækken** nederst i `AccountRows` i `settings.tsx`.
- [x] **3. `ProfileGate`,** før `isProfileComplete`:

```tsx
  if (profile.closedAt) return <ClosedAccount profile={profile} userId={session.user.id} />;
```

- [x] **4. Landingens side** på begge sprog. `subpageMetadata` og `pageSlug`
  udvides med `deleteAccount` (`slet-konto` / `delete-account`), som `priser` og
  `pricing`. Indholdet på dansk:
  - Titel: "Slet din konto hos Storvify"
  - Trin: "1. Log ind på my.storvify.com eller i appen. 2. Gå til Indstillinger,
    Konto. 3. Vælg Slet konto."
  - "Slettes efter 30 dage: din profil, dine bøger, svar, optagelser og din
    stemme."
  - "Bevares: dine køb uden navn, fordi loven kræver det af vores regnskab."
  - "Har du spørgsmål? Vi svarer gerne." med knappen "Skriv til os" (support@storvify.com).
  - Knap til `https://my.storvify.com/settings/account`
- [x] **5.** Prøv i browseren med testkontoen, på mobil og desktop.
  **Stop: Marc committer.**

**Ændret under bygningen:** Dialogen tømmer også query-cachen efter log ud,
ellers viser et nyt login i samme fane kort appen med den gamle profil. De
gældende tekster på landingens side står i `apps/web/lib/content.ts`
(`deleteAccountPage`), og siden er bygget som privatliv og vilkår. Skærmene er
set i browseren med opdigtede data. Hele forløbet er prøvet med en rigtig
testkonto den 22. dec. 2026: lukket i bred visning, genåbnet i smal. De 4 bøger
kom tilbage, 4 tidligere slettede blev ved med at være slettet, og kreditten var
urørt. Ikke prøvet: mailen til familien og den endelige sletning efter 30 dage.

---

## Opgave 7: Apple og PostHog

Tilføj hver nøgle i samme ændring som koden, for en nøgle i schemaet er
påkrævet.

| Nøgle | Hvor den laves | Bruges af |
|---|---|---|
| `APPLE_TEAM_ID`, `APPLE_SIGNIN_KEY_ID`, `APPLE_SIGNIN_PRIVATE_KEY` | Apple Developer → Keys, "Sign in with Apple" | api |

- [x] **1. `apple-revoke.ts`** bytter koden fra appen til et token og trækker det
  tilbage. Slå Apples side "Revoke tokens" op, før det skrives, og bekræft
  felterne:

```ts
const CLIENT_ID = 'com.storvify.app';

function clientSecret(): string {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const body = `${part({ alg: 'ES256', kid: ENV.APPLE_SIGNIN_KEY_ID })}.${part({
    iss: ENV.APPLE_TEAM_ID, iat: now, exp: now + 300, aud: 'https://appleid.apple.com', sub: CLIENT_ID,
  })}`;
  const signature = sign('sha256', Buffer.from(body), { key: ENV.APPLE_SIGNIN_PRIVATE_KEY, dsaEncoding: 'ieee-p1363' });
  return `${body}.${signature.toString('base64url')}`;
}

/** Trækker "Log ind med Apple" tilbage. Kaster, hvis Apple siger nej. */
export async function revokeApple(code: string): Promise<void> {
  const common = { client_id: CLIENT_ID, client_secret: clientSecret() };
  const post = (path: string, fields: Record<string, string>) =>
    fetch(`https://appleid.apple.com/auth/${path}`, { method: 'POST', body: new URLSearchParams({ ...common, ...fields }) });
  const token = await post('token', { grant_type: 'authorization_code', code });
  if (!token.ok) throw new Error(`Apple token ${token.status}`);
  const { refresh_token } = (await token.json()) as { refresh_token: string };
  const revoked = await post('revoke', { token: refresh_token, token_type_hint: 'refresh_token' });
  if (!revoked.ok) throw new Error(`Apple revoke ${revoked.status}`);
}
```

  `AccountService.close` får `appleCode` med, og kalder `revokeApple` efter
  lukningen i en `try`: en fejl logges og stopper ikke sletningen.

- [x] **2. Mobilappen:** på iPhone, når `user.app_metadata.providers` indeholder
  `apple`, hentes koden, før kontoen lukkes. Annullerer brugeren Apples ark,
  lukkes kontoen ikke:

```ts
const { authorizationCode } = await AppleAuthentication.signInAsync({ requestedScopes: [] });
close.mutate({ appleCode: authorizationCode ?? undefined }, …);
```

- [x] **3. PostHog** i `purgeClosedAccounts`, før `deleteUser`. Bygget 26. dec.
  2026 som `deletePostHogPerson` i `packages/shared/src/posthog-query.ts`. Den
  bruger den nøgle, vi har (`POSTHOG_PERSONAL_API_KEY`), som også har fået
  `person:write`. Fejler det, springes kontoen over og prøves igen næste dag.

- [ ] **4.** Prøv Apple på en rigtig iPhone: efter sletningen er Storvify væk
  under Indstillinger → Apple-konto → Log ind med Apple. **Stop: Marc committer.**

---

## Opgave 8: Dokumentation

- [x] `docs/DOMAIN.md`: nyt afsnit "Sletning af konto", og ret "En konto med bøger
  kan ikke slettes" til den nye regel.
- [x] `docs/RETENTION.md`: "Profil og konto" er bygget, "Stemmeprøve", PostHog og
  Apple, og `closed_at`/`close_reminder_at`.
- [x] `docs/DEPLOYMENT.md`: linket `/slet-konto` til Googles dataformular. De nye
  nøgler skrives ind sammen med opgave 7.
- [x] Privatlivspolitikken (`packages/shared/src/legal.ts`): 30 dages frist, at
  købene bevares uden navn, og at backups roterer. Godkendt af
  Marc 22. dec. 2026, ikke juridisk tjekket.
- [ ] Kryds af i #23, #35 og #152. Venter, til koden er udgivet. **Stop: Marc committer.**

## Rækkefølge

```
1 (ordrer) → 2 (admin)
     └────→ 3 → 4 → 5 → 6 → 8
                     └→ 7 (når nøglerne er klar)
```

Udrul 1 for sig. 3 og 4 skal ud sammen eller før appen: ellers lukkes konti, som
ingen sletter. Webappen og mobilappen må først vise knappen, når api og worker
kører med 3 og 4.

## Risici

- **Betalingsplanen** (`2026-12-22-betaling-i-mobilappen.md`) rører også
  `orders`, `refunds` og `sample.service.ts`. Byg ikke de to samtidig.
- **Fælles database:** en migration fra udvikling rammer produktionen. Begge
  migrationer her udvider kun, så den kode, der kører live, bliver ved med at
  virke.
- **En gammel app** kender ikke `closedAt` og viser en fejl i biblioteket for en
  lukket konto. Brugeren kan genåbne på web.
