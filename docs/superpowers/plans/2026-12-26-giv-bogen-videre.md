# Giv bogen videre, del 1: byggeplan

> **For den, der bygger (også Claude):** brug `superpowers:executing-plans`, og
> tag én opgave ad gangen. Trinene har flueben (`- [ ]`). **Claude committer
> aldrig** (PROJECT.md): hver opgave slutter med et stop, hvor Marc committer.
> Arbejd på `develop`, ingen worktrees.

**Mål:** Den, der sletter sin konto, kan give en færdig bog videre til en i
familien, som selv siger ja. Resten slettes som i dag.

**Løsning:** Valget gemmes i `book_handovers`, og intet flyttes, før de 30 dage
er gået. Så skifter `books.creator_id` ejer, råmaterialet slettes, og
`books.handed_over_at` siger, at bogen er færdig uden det. Databaselogikken
ligger i én fil i `packages/db`, som api og worker deler.

**Teknik:** Drizzle, NestJS, BullMQ, React, Expo, vitest med PGlite.

**Spec:** `docs/superpowers/specs/2026-12-26-giv-bogen-videre-design.md`

## Status og afvigelser

Opgave 1-6 og dokumentationen er bygget 26. dec. 2026. Migrationen
(`0102_book_handover`) er kørt samme dag. Android er prøvet i emulatoren
med opdigtede data, også ved dobbelt skriftstørrelse. Tilbage står juristen,
teksterne (udkast i `docs/superpowers/specs/2026-12-26-giv-bogen-videre-jurist.md`),
prøven med to testkonti og udgivelsen. Koden afviger fra planen her:

- En ekstra mail, `unclaimed`, til familien 7 dage før, når ingen har sagt ja.
  Familiemailen siger "kan ikke længere læse", og det passer ikke endnu dér.
- Et svar afvises, når fristen er gået.
- Samtykket nævner også oplæsningen. Må den ikke følge med, flyttes
  `chapterAudio` til `HANDOVER_DELETES`, og `readAloud` sættes til null.
- Opslag, idéer til opslag og forespørgsler til en betalende voksen
  (`book_payers`) slettes også.
- Valgene har ingen kant (`docs/STYLEGUIDE.md`), og hooks får `userId` med.

## Regler for alle opgaver

- **Slået fra, til juristen har svaret** på spørgsmål 1, 3 og 4 i spec'en:
  `HANDOVER_ENABLED = false`. Slået fra ser alt ud som i dag.
- Udvikling og produktion deler database. **Vis SQL'en til Marc, og få et ja, før
  `pnpm migrate` køres** (`packages/db/CLAUDE.md`).
- Ingen test må slette en rigtig konto.
- "Giv den videre" og "Slet den også" står lige tydeligt, og intet er valgt på
  forhånd. Samtykket er sit eget flueben, aldrig sat på forhånd.
- Api'en sender aldrig en ny værdi i `role`: ældre mobilapps afviser så hele
  biblioteket.
- Al tekst ligger i da/en-filer. Logs har kun id'er og tal.
- Læs `docs/STYLEGUIDE.md` før opgave 5 og 6.
- Efter hver opgave: `pnpm typecheck && pnpm lint` og de nævnte tests.

## Filer

| Fil | Ansvar |
|---|---|
| `packages/db/src/schema/handovers.ts` (ny) | Tabellen `book_handovers` |
| `packages/db/src/handovers.ts` (ny) | Gem valget, og afgør det efter fristen |
| `packages/shared/src/handover.ts` (ny) | Kontakt, samtykkets version og skemaer |
| `apps/api/src/profiles/handover.service.ts` (ny) | Valgmuligheder, tilbud og svar |
| `apps/api/src/profiles/account.service.ts` | Tager imod valget, når kontoen lukkes |
| `apps/worker/src/retention/account-retention.ts` | Mails og afgørelsen |
| `handover-choice.tsx`, `handover-card.tsx` i web og mobil (nye) | Valget i arket og tilbuddet på forsiden |

---

## Opgave 1: Overdragelsen i databasen

**Filer:** `packages/db/src/schema/handovers.ts` (ny), `schema/index.ts`,
`schema/books.ts`, `packages/db/src/handovers.ts` (ny), `index.ts`,
`closed-accounts.ts`
**Test:** `apps/api/src/profiles/handover.test.ts` (ny)

**Giver videre:**
`closeAccount(db, userId, now, handovers?: NewHandover[]): Promise<boolean>`,
`settleHandovers(db, cutoff): Promise<{ handedOver: number; deleted: number }>`,
`bookHandovers`, `books.handedOverAt`

- [x] **1. Skriv testene.** Kopiér opsætningen (`beforeEach` med PGlite) fra
  `account.test.ts`. `HEIR` er endnu en bruger i `auth.users` og `profiles`.

```ts
const offer = (bookId: string) => ({ bookId, toUserId: HEIR, consentVersion: '1' });

// En færdig bog med ét svar, som HEIR kan læse.
async function sharedBook() {
  const id = await book(USER, 'Mormors gård');
  await db.insert(bookAccess).values([
    { bookId: id, userId: USER, role: 'creator' },
    { bookId: id, userId: HEIR, role: 'recipient' },
  ]);
  await db.insert(bookChapters).values({ bookId: id, index: 0, title: 'Gården', content: [], wordCount: 0, promptVersion: '1' });
  await db.insert(interviewSessions).values({ bookId: id });
  return id;
}

it('en bog, modtageren har sagt ja til, skifter ejer uden svarene, når fristen er gået', async () => {
  const id = await sharedBook();
  await closeAccount(db, USER, BEFORE, [offer(id)]);
  await db.update(bookHandovers).set({ acceptedAt: BEFORE });
  await settleHandovers(db, CLOSED);

  const [row] = await db.select().from(books);
  expect(row).toMatchObject({ id, creatorId: HEIR, deletedAt: null });
  expect(row!.handedOverAt).not.toBeNull();
  expect(await db.select().from(bookChapters)).toHaveLength(1);
  expect(await db.select().from(interviewSessions)).toHaveLength(0);
  expect((await db.select().from(bookAccess)).map((a) => a.userId)).toEqual([HEIR]);
  // Nu kan fortællerens konto slettes helt.
  expect(await expiredAccounts(db, CLOSED)).toEqual([USER]);
});

it.each(['intet svar', 'nej', 'modtageren har lukket sin konto'])('bogen slettes ved: %s', async (reason) => {
  const id = await sharedBook();
  await closeAccount(db, USER, BEFORE, [offer(id)]);
  if (reason === 'nej') await db.update(bookHandovers).set({ declinedAt: BEFORE });
  if (reason === 'modtageren har lukket sin konto') {
    await db.update(bookHandovers).set({ acceptedAt: BEFORE });
    await closeAccount(db, HEIR, CLOSED);
  }
  await settleHandovers(db, CLOSED);
  expect((await deletedAt()).get(id)).toEqual(BEFORE);
});

it('intet flyttes før fristen, og en genåbning fjerner valget', async () => {
  const id = await sharedBook();
  await closeAccount(db, USER, CLOSED, [offer(id)]);
  await db.update(bookHandovers).set({ acceptedAt: CLOSED });
  await settleHandovers(db, BEFORE);
  expect((await db.select().from(books))[0]).toMatchObject({ creatorId: USER, deletedAt: null });

  await reopenAccount(db, USER, BEFORE);
  expect(await db.select().from(bookHandovers)).toHaveLength(0);
});

// En ny tabel med bogens data skal placeres bevidst, ellers følger fortællerens
// råmateriale med til den nye ejer.
it('hver tabel med book_id er enten slettet eller beholdt ved en overdragelse', () => {
  const withBook = Object.values(schema)
    .filter((value): value is PgTable => is(value, PgTable))
    .filter((table) => 'bookId' in getTableColumns(table))
    .map((table) => getTableName(table));
  const placed = [...HANDOVER_DELETES.map((table) => getTableName(table)), ...HANDOVER_KEEPS];
  expect(placed.sort()).toEqual(withBook.sort());
});
```

  `is`, `getTableColumns` og `getTableName` kommer fra `drizzle-orm`, `PgTable`
  fra `drizzle-orm/pg-core`.

- [x] **2. Kør dem.** `pnpm --filter @storvify/api exec vitest run src/profiles/handover.test.ts`.
  Forventet: fejler, fordi `bookHandovers` ikke findes.

- [x] **3. Skemaet.** I `books` efter `deletedAt`:

```ts
    // Sat, når bogen er givet videre, og fortællerens svar er slettet. Bogen er
    // færdig, uanset hvad der mangler, og ejeren kan ikke ændre den.
    handedOverAt: timestamp({ withTimezone: true }),
```

  `schema/handovers.ts`, eksporteret fra `schema/index.ts`:

```ts
import { check, index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { books } from './books';
import { createdAt } from './columns';
import { profiles } from './profiles';

/**
 * En bog, fortælleren vil give videre, når kontoen slettes (docs/DOMAIN.md).
 * Rækken findes kun i de 30 dage. RLS uden policies: kun api og worker.
 */
export const bookHandovers = pgTable(
  'book_handovers',
  {
    bookId: uuid().primaryKey().references(() => books.id, { onDelete: 'cascade' }),
    toUserId: uuid().notNull().references(() => profiles.id, { onDelete: 'cascade' }),
    // Teksten, fortælleren sagde ja til (HANDOVER_CONSENT_VERSION).
    consentVersion: text().notNull(),
    acceptedAt: timestamp({ withTimezone: true }),
    declinedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index('book_handovers_to_user_id_idx').on(t.toUserId),
    check('book_handovers_one_answer_check', sql`${t.acceptedAt} is null or ${t.declinedAt} is null`),
  ],
).enableRLS();
```

- [x] **4. Logikken.** `packages/db/src/handovers.ts`, eksporteret fra `index.ts`:

```ts
import { and, eq, inArray, isNull, lt } from 'drizzle-orm';
import type { Db } from './client';
import {
  audioTracks, bookAccess, bookChapters, bookHandovers, bookInvites, bookOutlines, bookPromptChoices, books,
  bookSetupSteps, bookWritings, chapterReports, chapterRequests, contentIdeas, followUpReports, generationJobs,
  interviewSessions, marketingConsents, memoryGaps, posts, profiles, storyBibles, storyFacts, topicFollowUps,
} from './schema';

export type NewHandover = { bookId: string; toUserId: string; consentVersion: string };

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

/**
 * Fortællerens råmateriale. Det følger aldrig med til den nye ejer. Opslag og
 * idéer om bogen slettes også, som når en bog slettes: samtykket til dem var
 * fortællerens.
 */
export const HANDOVER_DELETES = [
  audioTracks, bookHandovers, bookInvites, bookOutlines, bookPromptChoices, bookSetupSteps, bookWritings,
  contentIdeas, followUpReports, generationJobs, interviewSessions, marketingConsents, memoryGaps, posts,
  storyBibles, storyFacts, topicFollowUps,
];

/** Bogen selv, familiens adgang, og rækker med kun tal og id'er. */
export const HANDOVER_KEEPS = ['ai_usage', 'book_access', 'book_chapters', 'chapter_audio', 'gift_cards', 'orders'];

/**
 * Afgør overdragelser fra konti lukket før `cutoff`. Har modtageren sagt ja og
 * stadig adgang og en åben konto, skifter bogen ejer. Ellers får den kontoens
 * tidspunkt i deleted_at og slettes af den oprydning, der kører lige efter.
 */
export async function settleHandovers(db: Db, cutoff: Date): Promise<{ handedOver: number; deleted: number }> {
  const due = await db
    .select({ bookId: bookHandovers.bookId, narrator: books.creatorId })
    .from(bookHandovers)
    .innerJoin(books, eq(books.id, bookHandovers.bookId))
    .innerJoin(profiles, eq(profiles.id, books.creatorId))
    .where(lt(profiles.closedAt, cutoff));
  const result = { handedOver: 0, deleted: 0 };
  for (const { bookId, narrator } of due) {
    await db.transaction(async (tx) => {
      const [heir] = await tx
        .select({ id: bookHandovers.toUserId, acceptedAt: bookHandovers.acceptedAt })
        .from(bookHandovers)
        .innerJoin(profiles, and(eq(profiles.id, bookHandovers.toUserId), isNull(profiles.closedAt)))
        .innerJoin(
          bookAccess,
          and(eq(bookAccess.bookId, bookHandovers.bookId), eq(bookAccess.userId, bookHandovers.toUserId)),
        )
        .where(eq(bookHandovers.bookId, bookId));
      if (heir?.acceptedAt) {
        await handOver(tx, bookId, narrator, heir.id);
        result.handedOver += 1;
        return;
      }
      const [owner] = await tx.select({ closedAt: profiles.closedAt }).from(profiles).where(eq(profiles.id, narrator));
      await tx.update(books).set({ deletedAt: owner!.closedAt }).where(eq(books.id, bookId));
      await tx.delete(bookHandovers).where(eq(bookHandovers.bookId, bookId));
      result.deleted += 1;
    });
  }
  return result;
}

async function handOver(tx: Tx, bookId: string, narrator: string, heir: string): Promise<void> {
  const chapters = tx.select({ id: bookChapters.id }).from(bookChapters).where(eq(bookChapters.bookId, bookId));
  await tx.delete(chapterRequests).where(inArray(chapterRequests.chapterId, chapters));
  await tx.delete(chapterReports).where(inArray(chapterReports.chapterId, chapters));
  for (const table of HANDOVER_DELETES) await tx.delete(table).where(eq(table.bookId, bookId));
  // Fundene fra faktatjekket citerer svarene.
  await tx.update(bookChapters).set({ issues: [] }).where(eq(bookChapters.bookId, bookId));
  await tx.delete(bookAccess).where(and(eq(bookAccess.bookId, bookId), eq(bookAccess.userId, narrator)));
  await tx
    .update(books)
    .set({ creatorId: heir, handedOverAt: new Date(), recipientInfo: null })
    .where(eq(books.id, bookId));
}
```

  Teaserlyden i `audio_tracks` har så ingen række, og filen tages af
  `deleteOrphanFiles`.

- [x] **5. Luk og genåbn.** I `closeAccount` (fjerde parameter
  `handovers: NewHandover[] = []`), før bøgerne får `deletedAt`:

```ts
    if (handovers.length > 0) await tx.insert(bookHandovers).values(handovers);
    const kept = handovers.map(({ bookId }) => bookId);
    await tx
      .update(books)
      .set({ deletedAt: now })
      .where(and(eq(books.creatorId, userId), isNull(books.deletedAt), notInArray(books.id, kept)));
```

  I `reopenAccount`, før `closedAt` nulstilles:

```ts
    await tx
      .delete(bookHandovers)
      .where(inArray(bookHandovers.bookId, tx.select({ id: books.id }).from(books).where(eq(books.creatorId, userId))));
```

- [x] **6. Kør testene igen,** også `account.test.ts`. Forventet: alle grønne.
- [x] **7. Lav migrationen.** `pnpm --filter @storvify/db generate --name=book_handover`.
  Den må kun tilføje tabellen, indekset, RLS og `books.handed_over_at`. **Vis
  SQL'en til Marc, og vent på et ja,** før `pnpm migrate`. Tjek bagefter
  `relrowsecurity` for `book_handovers`.
- [ ] **8. Stop.** Marc committer.

---

## Opgave 2: Api'en

**Filer:** `packages/shared/src/handover.ts` (ny), `index.ts`, `account.ts`,
`book.ts`; `apps/api/src/profiles/handover.service.ts` (ny),
`account.service.ts`, `profiles.controller.ts`, modulet for profiler;
`apps/api/src/books/books.service.ts`; `apps/api/src/access/access.service.ts`;
`packages/api-client/src/client.ts`, `hooks.tsx`
**Test:** `apps/api/src/profiles/handover.test.ts`, `apps/api/src/access/access.test.ts`

**Bruger:** opgave 1.
**Giver videre:** `Book.keeper`, `ownsBook(book)`, `HandoverOption`,
`HandoverOffer`, `useHandoverOptions(enabled)`, `useHandoverOffers()`,
`useAnswerHandover()`, `CloseAccount.handovers`

- [x] **1. Skemaerne.** `packages/shared/src/handover.ts`:

```ts
import { z } from 'zod';
import { BookCoverColorSchema } from './book';

/** Slået fra, til juristen har svaret (specs/2026-12-26-giv-bogen-videre-design.md). */
export const HANDOVER_ENABLED = false;

/** Versionen af teksten ved fluebenet (`handover.consent`). Ny tekst, ny version. */
export const HANDOVER_CONSENT_VERSION = '1';

/** En færdig bog, der kan gives videre, og dem, der kan få den. */
export const HandoverOptionSchema = z.object({
  bookId: z.uuid(),
  title: z.string(),
  people: z.array(z.object({ userId: z.uuid(), name: z.string().nullable(), email: z.string().nullable() })).min(1),
});
export type HandoverOption = z.infer<typeof HandoverOptionSchema>;

/** Et tilbud om at overtage en bog, der ikke er svaret på. */
export const HandoverOfferSchema = z.object({
  bookId: z.uuid(),
  title: z.string(),
  coverColor: BookCoverColorSchema,
  fromName: z.string().nullable(),
  answerBefore: z.iso.datetime(),
});
export type HandoverOffer = z.infer<typeof HandoverOfferSchema>;

export const AnswerHandoverSchema = z.object({ accept: z.boolean() });
export type AnswerHandover = z.infer<typeof AnswerHandoverSchema>;
```

  I `account.ts` får `CloseAccountSchema` et felt. Default gør, at ældre apps
  lukker kontoen som i dag:

```ts
export const CloseAccountSchema = z
  .object({
    appleCode: z.string().min(1).optional(),
    handovers: z.array(z.object({ bookId: z.uuid(), toUserId: z.uuid() })).default([]),
  })
  .default({ handovers: [] });
export type CloseAccount = z.input<typeof CloseAccountSchema>;
```

  I `book.ts`: `keeper: z.boolean().default(false)` i `BookSchema` efter `role`,
  med kommentaren "Bogen er givet videre til brugeren: må dele og slette, men
  ikke ændre. Eget felt, fordi ældre apps afviser en ny rolle.", og:

```ts
/** Må dele bogen, fjerne adgang og slette den. */
export const ownsBook = (book: Pick<Book, 'role' | 'keeper'>): boolean => book.role === 'creator' || book.keeper;
```

- [x] **2. Skriv testene.** I `handover.test.ts` med rigtig `BooksService` og
  `AccessService`, sat op som i `access.test.ts`:

```ts
it('den nye ejer kan læse, dele og slette, men ikke ændre bogen', async () => {
  const id = await handedOverBook(); // sharedBook + closeAccount + ja + settleHandovers
  const book = await booksService.get(HEIR, id);
  expect(book).toMatchObject({ role: 'recipient', keeper: true, progress: { stage: 'ready' } });
  await expect(access.createLink(HEIR, id)).resolves.toMatchObject({ people: [] });
  await expect(booksService.rename(HEIR, id, { title: 'Ny' })).rejects.toBeInstanceOf(ForbiddenException);
  await expect(booksService.getAsCreator(HEIR, id)).rejects.toBeInstanceOf(ForbiddenException);
  await booksService.delete(HEIR, id);
  await expect(booksService.get(HEIR, id)).rejects.toBeInstanceOf(NotFoundException);
});

it('en bog kan kun gives til en, der kan læse den', async () => {
  const id = await sharedBook();
  await expect(service.close(USER, undefined, { handovers: [{ bookId: id, toUserId: STRANGER }] }))
    .rejects.toBeInstanceOf(BadRequestException);
  expect((await db.select().from(profiles)).find((p) => p.id === USER)?.closedAt).toBeNull();
});

it('kun modtageren kan svare, og kun én gang', async () => {
  const id = await sharedBook();
  await closeAccount(db, USER, new Date(), [offer(id)]);
  await expect(handovers.answer(STRANGER, id, true)).rejects.toBeInstanceOf(NotFoundException);
  await handovers.answer(HEIR, id, true);
  await expect(handovers.answer(HEIR, id, false)).rejects.toBeInstanceOf(NotFoundException);
});
```

  Kør dem. Forventet: fejler på manglende `HandoverService`. Kontakten gives med
  til tjenesten, så testene kan slå den til:
  `vi.mock('@storvify/shared', async (original) => ({ ...(await original<object>()), HANDOVER_ENABLED: true }))`.

- [x] **3. `HandoverService`.**

```ts
/** En bog givet videre, når kontoen slettes (docs/DOMAIN.md, "Giv bogen videre"). */
@Injectable()
export class HandoverService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly books: BooksService,
  ) {}

  /** Brugerens færdige bøger, som mindst én anden med en åben konto kan læse. */
  async options(userId: string): Promise<HandoverOption[]> {
    if (!HANDOVER_ENABLED) return [];
    const ids = await this.books.readyBookIds(userId);
    if (ids.length === 0) return [];
    const rows = await this.db
      .select({
        bookId: books.id,
        title: books.title,
        userId: bookAccess.userId,
        name: profiles.name,
        email: authUsersWithEmail.email,
      })
      .from(bookAccess)
      .innerJoin(books, eq(books.id, bookAccess.bookId))
      .innerJoin(profiles, and(eq(profiles.id, bookAccess.userId), isNull(profiles.closedAt)))
      .leftJoin(authUsersWithEmail, eq(authUsersWithEmail.id, bookAccess.userId))
      .where(and(inArray(bookAccess.bookId, ids), ne(bookAccess.userId, userId)))
      .orderBy(asc(books.createdAt), asc(bookAccess.createdAt));
    const options = new Map<string, HandoverOption>();
    for (const { bookId, title, ...person } of rows) {
      const option = options.get(bookId) ?? { bookId, title, people: [] };
      option.people.push(person);
      options.set(bookId, option);
    }
    return [...options.values()];
  }

  /** Valgene, som databasen skal have dem. 400, hvis en bog eller person ikke kan vælges. */
  async check(userId: string, chosen: { bookId: string; toUserId: string }[]): Promise<NewHandover[]> {
    if (chosen.length === 0) return [];
    const options = await this.options(userId);
    const valid = chosen.every(({ bookId, toUserId }) =>
      options.find((option) => option.bookId === bookId)?.people.some((person) => person.userId === toUserId),
    );
    if (!valid || new Set(chosen.map(({ bookId }) => bookId)).size !== chosen.length) {
      throw new BadRequestException('A book cannot be handed over to this person');
    }
    return chosen.map((choice) => ({ ...choice, consentVersion: HANDOVER_CONSENT_VERSION }));
  }

  /** Tilbud til brugeren, der venter på et svar. */
  async offers(userId: string): Promise<HandoverOffer[]> {
    const rows = await this.db
      .select({
        bookId: books.id,
        title: books.title,
        coverColor: books.coverColor,
        fromName: profiles.name,
        closedAt: profiles.closedAt,
      })
      .from(bookHandovers)
      .innerJoin(books, eq(books.id, bookHandovers.bookId))
      .innerJoin(profiles, and(eq(profiles.id, books.creatorId), gte(profiles.closedAt, accountCutoff())))
      .where(and(eq(bookHandovers.toUserId, userId), unanswered));
    return rows.map(({ closedAt, ...offer }) => ({
      ...offer,
      answerBefore: accountDeletionDate(closedAt!).toISOString(),
    }));
  }

  async answer(userId: string, bookId: string, accept: boolean): Promise<void> {
    const now = new Date();
    const [answered] = await this.db
      .update(bookHandovers)
      .set(accept ? { acceptedAt: now } : { declinedAt: now })
      .where(and(eq(bookHandovers.bookId, bookId), eq(bookHandovers.toUserId, userId), unanswered))
      .returning({ bookId: bookHandovers.bookId });
    if (!answered) throw new NotFoundException('No offer to answer');
  }
}

const unanswered = and(isNull(bookHandovers.acceptedAt), isNull(bookHandovers.declinedAt));
```

- [x] **4. Ruterne** i `profiles.controller.ts`:
  `GET /me/handover-options`, `GET /me/handovers` og `POST /me/handovers/:bookId`
  (204, `AnswerHandoverSchema`, `ParseUUIDPipe`). `POST /me/close` sender hele
  `input` videre. Registrér tjenesten i modulet.

- [x] **5. `AccountService.close(userId, role, input)`.** Før kontoen lukkes:

```ts
    const handovers = await this.handovers.check(userId, input.handovers ?? []);
    const kept = new Set(handovers.map(({ bookId }) => bookId));
    // Familien skal kun høre om de bøger, der forsvinder nu.
    const sharedBookIds = (await this.books.readyBookIds(userId)).filter((id) => !kept.has(id));
    const now = new Date();
    if (!(await closeAccount(this.db, userId, now, handovers))) return;
```

  Resten bruger `input.appleCode`. Ret de tre gamle kald i `account.test.ts` til
  den nye signatur.

- [x] **6. `BooksService`.** I `toBook` står der `keeper: row.handedOverAt !== null && role === 'recipient' && row.creatorId === userId`,
  så `toBook` får `userId` med som argument. For en overdraget bog bruges ikke
  `bookProgress`:

```ts
    // Svar og disposition er slettet, så trinnet kan ikke regnes ud af dem.
    progress: row.handedOverAt ? { stage: 'ready', percent: 100, actor: 'user' } : bookProgress({ … som i dag … }),
    chapters: { done: state.chaptersWritten, total: row.handedOverAt ? state.chaptersWritten : total },
```

  `readyBookIds` filtrerer med `ownsBook(book)`, så bogen kan gives videre igen.
  Ny metode, som `delete` også bruger i stedet for sit eget opslag:

```ts
  /** Bogen for den, der ejer den: skaberen, eller den, bogen er givet videre til. */
  async getAsOwner(userId: string, id: string): Promise<Book> {
    const book = await this.get(userId, id);
    if (!ownsBook(book)) throw new ForbiddenException('Only the owner can do this');
    return book;
  }
```

- [x] **7. `AccessService`.** `overview`, `inviteByEmail`, `revoke` og `remove`
  bruger `getAsOwner`. `overview` udelader ejeren selv
  (`ne(bookAccess.userId, userId)`), og `remove` sletter aldrig ejerens egen
  række (samme betingelse).
- [x] **8. Klient og hooks.** `me.handoverOptions()`, `me.handoverOffers()`,
  `me.answerHandover(bookId, input)` i `client.ts` med skemaerne ovenfor. I
  `hooks.tsx` tre hooks efter mønstret for `useMyCredit` og `useCloseAccount`;
  et svar invaliderer tilbuddene og bøgerne.
- [x] **9. Kør** testene i `apps/api` og `packages/shared`. Forventet: grønne.
- [ ] **10. Stop.** Marc committer.

---

## Opgave 3: Mails og afgørelsen efter 30 dage

**Filer:** `apps/worker/src/mail/account-mail-content.ts`, `mail/i18n/da.json`,
`en.json`, `retention/account-retention.ts`, `retention/retention.processor.ts`

**Bruger:** `settleHandovers`, `bookHandovers`.

- [x] **1. Mailen `handover`.** Tilføj den i `AccountMail`. Den har knap som
  `closed`. Teksterne (en.json får samme på engelsk):

| Nøgle | Dansk |
|---|---|
| `account.handover.subject` | {name} vil give dig en bog |
| `account.handover.kicker` | En bog til dig |
| `account.handover.title` | {name} vil give dig bogen {titles} |
| `account.handover.lead` | {name} har slettet sin konto og ønsker, at du passer på bogen. Åbn Storvify, og sig ja inden den {date}. Ellers slettes den. |
| `account.handover.button` | Se bogen |
| `account.handover.note` | Siger du ja, kan du læse, dele og slette bogen. Svar og optagelser følger ikke med. |
| `account.handover.footer` | Du får mailen, fordi {name} har delt en bog med dig. |
| `account.handover.text` | {name} vil give dig bogen {titles}. Åbn Storvify, og sig ja inden den {date}. Ellers slettes den.\n\n{url} |

- [x] **2. Når kontoen lukkes.** I `mailClosedAccount`, efter mailen til
  brugeren og **før** `if (sharedBookIds.length === 0) return;`:

```ts
  await mailOffers(db, userId, owner.name, deletedOn);
```

```ts
/** Mail til dem, der er tilbudt en bog og ikke har svaret. */
async function mailOffers(db: Db, narrator: string, name: string | null, deletedOn: Date): Promise<void> {
  const offers = await db
    .select({ userId: bookHandovers.toUserId, locale: profiles.locale, title: books.title })
    .from(bookHandovers)
    .innerJoin(books, and(eq(books.id, bookHandovers.bookId), eq(books.creatorId, narrator)))
    .innerJoin(profiles, and(eq(profiles.id, bookHandovers.toUserId), isNull(profiles.closedAt)))
    .where(and(isNull(bookHandovers.acceptedAt), isNull(bookHandovers.declinedAt)));
  for (const { userId, locale, title } of offers) {
    await mailTo(userId, 'handover', { locale, name, titles: [title], deletedOn });
  }
}
```

- [x] **3. Ved påmindelsen, 7 dage før.** Træk løkken, der mailer familien, ud
  af `mailClosedAccount` til `mailFamily(db, bookIds, name, deletedOn)`. I
  `remindClosedAccounts` får `accountsToRemind` også `profiles.name` med, og
  efter påmindelsen er sendt:

```ts
    const open = await db
      .select({ bookId: bookHandovers.bookId })
      .from(bookHandovers)
      .innerJoin(books, and(eq(books.id, bookHandovers.bookId), eq(books.creatorId, id)))
      .where(isNull(bookHandovers.acceptedAt));
    const deletedOn = accountDeletionDate(closedAt);
    await mailOffers(db, id, name, deletedOn);
    // Ingen har sagt ja, så resten af familien mister også bogen.
    if (open.length > 0) await mailFamily(db, open.map(({ bookId }) => bookId), name, deletedOn);
```

  Påmindelsen til fortælleren får en linje mere, når `open` ikke er tom
  (`account.reminder.unanswered`: "Ingen har sagt ja til at overtage {titles},
  så den slettes også."). Den sendes med som `titles`.

- [x] **4. Oprydningen.** I `retention.processor.ts`, mellem påmindelsen og
  `purgeDeletedBooks`, så en bog uden ja slettes i samme kørsel:

```ts
      const { handedOver, deleted } = await settleHandovers(this.db, accountCutoff());
      if (handedOver + deleted > 0) this.logger.log(`Handed over ${handedOver} books, ${deleted} without a yes`);
```

- [x] **5. Se mailene.** Byg `handover` og `reminder` på begge sprog med et lille
  script i scratchpad, og se HTML'en i browseren. Send ingen.
- [ ] **6. Stop.** Marc committer.

---

## Opgave 4: Tekster til appen

**Filer:** `packages/shared/src/i18n/app.da.json`, `app.en.json`

- [x] **1. Tilføj teksterne,** og byg shared (`pnpm --filter @storvify/shared build`).

| Nøgle | Dansk | Engelsk |
|---|---|---|
| `handover.title` | Hvad skal der ske med {title}? | What should happen to {title}? |
| `handover.give` | Giv den videre til {name} | Give it to {name} |
| `handover.delete` | Slet den også | Delete it too |
| `handover.info` | {name} skal selv sige ja. Dine svar og optagelser slettes stadig. | {name} has to say yes. Your answers and recordings are still deleted. |
| `handover.consent` | Jeg siger ja til, at Storvify gemmer bogen og giver den videre, også det personlige, jeg har fortalt i den | I agree that Storvify keeps the book and passes it on, including the personal things I have told in it |
| `handover.next` | Fortsæt | Continue |
| `handover.offer` | {name} vil give dig bogen {title} | {name} wants to give you the book {title} |
| `handover.offerLead` | Sig ja inden den {date}, ellers slettes den. Du kan læse, dele og slette bogen, men ikke ændre den. | Say yes before {date}, or it will be deleted. You can read, share and delete the book, but not change it. |
| `handover.accept` | Ja, jeg passer på den | Yes, I will look after it |
| `handover.decline` | Nej tak | No thanks |
| `handover.declineConfirm` | Så slettes bogen den {date}. Det kan ikke laves om. | Then the book is deleted on {date}. This cannot be changed. |
| `handover.error` | Dit svar blev ikke gemt. Prøv igen. | Your answer was not saved. Try again. |
| `deleteAccount.otherBooks` | Dine andre bøger og alle svar og optagelser | Your other books and all answers and recordings |

  Samtykketeksten er et udkast. Ændrer juristen den, sættes
  `HANDOVER_CONSENT_VERSION` op.
- [ ] **2. Stop.** Marc committer.

---

## Opgave 5: Web

**Filer:** `apps/app/src/components/account/handover-choice.tsx` (ny),
`delete-account-dialog.tsx`, `apps/app/src/components/library/handover-card.tsx`
(ny), `pages/library/library.tsx`, `pages/account/family.tsx`,
`pages/book/book-home.tsx`, `components/book/book-menu.tsx`

- [x] **1. Valget.** Et trin før det nuværende indhold i `DeleteAccountDialog`,
  kun når `useHandoverOptions` giver bøger. `null` er "slet", `undefined` er
  "ikke valgt":

```tsx
export type Choices = Record<string, string | null>;

export function HandoverChoice({
  options,
  choices,
  onChoose,
}: {
  options: HandoverOption[];
  choices: Choices;
  onChoose: (bookId: string, toUserId: string | null) => void;
}) {
  const { t } = useI18n();
  return options.map(({ bookId, title, people }) => {
    const name = (person: HandoverOption['people'][number]) => person.name ?? person.email ?? '';
    const chosen = people.find((person) => person.userId === choices[bookId]);
    const rows = [
      ...people.map((person) => ({ id: person.userId as string | null, label: t('handover.give', { name: name(person) }) })),
      { id: null, label: t('handover.delete') },
    ];
    return (
      <fieldset key={bookId} className="mt-5 flex flex-col gap-3">
        <legend className="mb-3 text-19 font-bold [overflow-wrap:anywhere]">{t('handover.title', { title })}</legend>
        {rows.map(({ id, label }) => (
          <label key={id ?? 'delete'} className="flex cursor-pointer items-center gap-3 rounded-box border border-base-300 p-4">
            <input
              type="radio"
              name={bookId}
              checked={choices[bookId] === id}
              onChange={() => onChoose(bookId, id)}
              className="radio radio-primary shrink-0"
            />
            <span className="font-medium [overflow-wrap:anywhere]">{label}</span>
          </label>
        ))}
        {chosen && <p className="sv-muted text-15">{t('handover.info', { name: name(chosen) })}</p>}
      </fieldset>
    );
  });
}
```

  Under valgene står fluebenet `handover.consent`, kun når mindst én bog gives
  videre. "Fortsæt" er slået fra, til hver bog har et valg, og fluebenet er sat,
  hvis det vises. Kan mulighederne ikke hentes, vises `deleteAccount.error`, og
  arket går ikke videre: ellers kunne bogen blive slettet uden spørgsmålet.
- [x] **2. Resten af arket.** Første punkt på listen er
  `deleteAccount.otherBooks`, når en bog gives videre. `submit` sender:

```ts
    const handovers = Object.entries(choices).flatMap(([bookId, toUserId]) => (toUserId ? [{ bookId, toUserId }] : []));
    closeAccount.mutate({ handovers }, { … som i dag … });
```

- [x] **3. Tilbuddet.** `HandoverCard` står øverst på forsiden, ét kort pr.
  tilbud fra `useHandoverOffers`: `CoverBook` i en lille udgave, `handover.offer`,
  `handover.offerLead`, "Ja, jeg passer på den" (primær) og "Nej tak" (ghost).
  "Nej tak" viser `handover.declineConfirm` med "Nej tak" og "Ja, jeg passer på
  den" igen, for svaret kan ikke laves om. Fejl vises med `FormError`. Mangler
  navnet, bruges samme tekst som `invite.fromNoName` gør i invitationen.
- [x] **4. Den nye ejers knapper.** `family.tsx` filtrerer med `ownsBook`,
  `book-home.tsx` viser "Del bog" for `ownsBook(book)`, og `BookMenu` får en
  `keeper`-prop: del og slet vises for begge, omdøb og farve kun for `creator`.
- [x] **5. Prøv det** med kontakten slået til lokalt og svar fra en
  attrap-api: ingen bøger, én bog, to bøger, fluebenet, fejl, og tilbuddet med ja
  og nej. Lys og mørk, 390 og 1280 px, og Design Slop Cop. **Sæt kontakten
  tilbage til `false`.**
- [ ] **6. Stop.** Marc committer.

---

## Opgave 6: Mobilappen

**Filer:** `apps/mobile/src/components/settings/handover-choice.tsx` (ny),
`delete-account-sheet.tsx`, `apps/mobile/src/features/library/handover-card.tsx`
(ny), `library-screen.tsx`, `book-menu.tsx`,
`apps/mobile/src/app/(app)/books/[id]/read/index.tsx`

- [x] **1. Valget.** Samme props og regler som web (`Choices`, `HandoverOption`),
  med appens egne komponenter:

```tsx
<View key={bookId} accessibilityRole="radiogroup" className="gap-3">
  <Text className="font-sans-bold">{t('handover.title', { title })}</Text>
  {rows.map(({ id, label }) => {
    const checked = choices[bookId] === id;
    return (
      <Pressable
        key={id ?? 'delete'}
        accessibilityRole="radio"
        accessibilityState={{ checked }}
        onPress={() => onChoose(bookId, id)}
        className={`min-h-14 flex-row items-center gap-3 rounded-box border p-4 ${checked ? 'border-primary' : 'border-base-300'}`}
      >
        <View className="size-6 items-center justify-center rounded-full border-2 border-primary">
          {checked ? <View className="size-3 rounded-full bg-primary" /> : null}
        </View>
        <Text className="flex-1 font-sans-medium">{label}</Text>
      </Pressable>
    );
  })}
</View>
```

  Fluebenet er appens `Checkbox`. Apples ark kommer først ved "Slet min konto",
  efter valget.
- [x] **2. `submit`** sender `{ appleCode, handovers }`, regnet ud som på web.
- [x] **3. Tilbuddet** øverst på `library-screen.tsx` med `Cover` (bredde 72),
  samme tekster, `Button` og `Alert`, og samme ekstra spørgsmål ved "Nej tak".
- [x] **4. Knapperne.** "Slet" i `book-menu.tsx` og "Del" i `read/index.tsx`
  vises for `ownsBook(book)`; omdøb og farve kun for `creator`.
- [x] **5. Prøv det** i simulatoren på iPhone og Android med attrap-api, også med
  stor tekst og mørk visning.
- [ ] **6. Stop.** Marc committer.

---

## Opgave 7: Dokumentation og åbning

- [x] **1. `docs/DOMAIN.md`:** et afsnit "Giv bogen videre" under "Sletning af
  konto", `keeper` under "Adgang til en bog", og ret "At give en bog videre er
  ikke bygget endnu".
- [x] **2. `docs/RETENTION.md`:** `book_handovers` (hvem, samtykkets version og
  svar; højst 30 dage) og, at en overdraget bog lever hos den nye ejer.
- [ ] **3. Juristen** svarer på 1, 3 og 4 i spec'en. Må lydbogen ikke følge med,
  flyttes `chapterAudio` fra `HANDOVER_KEEPS` til `HANDOVER_DELETES`, og
  `readAloud` sættes til null.
- [ ] **4. Privatlivspolitikken, vilkårene og `/slet-konto`** på landingen (da og en).
- [ ] **5. Prøv hele vejen** med to testkonti, som Marc laver. Marc lukker selv
  kontoen og siger ja. Vent ikke 30 dage: selve afgørelsen er dækket af testene.
- [ ] **6. Udgiv i rækkefølge:** migration og api, så worker, web og mobil. Sæt
  `HANDOVER_ENABLED = true` til sidst i sin egen ændring.

## Risici

| Risiko | Hvad planen gør |
|---|---|
| Fortællerens svar følger med til familien | `HANDOVER_DELETES` og en test, der fejler, når en ny tabel med `book_id` ikke er placeret |
| Bogen forsvinder, når svarene slettes | `handed_over_at` giver trinnet `ready` direkte |
| En ældre app viser ikke valget | Kontoen lukkes som i dag, og bogen slettes |
| En ældre app får en rolle, den ikke kender | `role` er uændret, `keeper` er et nyt felt med default |
| Noget udgives, før juristen har svaret | `HANDOVER_ENABLED = false` |

Del 2 (arving på forhånd og hjælp ved dødsfald) får sin egen plan, når
spørgsmål 2 er besvaret.
