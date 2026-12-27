import {
  BookCoverColorSchema,
  BookRoleSchema,
  BookStatusSchema,
  LocaleSchema,
  ReadAloudSchema,
  STOCK_VOICES,
  type BookCoverColor,
  type BookRole,
  type BookStage,
  type BookStatus,
  type Locale,
  type ReadAloud,
  type SetupStep,
  type StockVoice,
} from '@storvify/shared';
import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  jsonb,
  pgPolicy,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { authenticatedRole, authUid } from 'drizzle-orm/supabase';
import { createdAt, oneOf, updatedAt } from './columns';
import { profiles } from './profiles';

export const books = pgTable(
  'books',
  {
    id: uuid().primaryKey().defaultRandom(),
    // Kort kode til adresser (BookCodeSchema). Nullable, indtil en senere
    // migration gør den påkrævet (udvid, træk sammen).
    code: text().unique(),
    // Restrict: en konto med bøger kan ikke slettes, før der er taget stilling
    // til bøgerne, så familien ikke mister dem uden varsel (docs/DOMAIN.md).
    creatorId: uuid()
      .notNull()
      .references(() => profiles.id, { onDelete: 'restrict' }),
    title: text().notNull(),
    // Omslagets farve, ens i lyst og mørkt tema. Skaberen kan skifte den.
    coverColor: text().$type<BookCoverColor>().notNull().default('bordeaux'),
    template: text().notNull(),
    // Skabelonens version, bogen blev startet med. Bogen bliver på den, også
    // når en nyere kommer (docs/BOOK_FLOWS.md).
    templateVersion: integer().notNull().default(1),
    // Sider oven i bogtypens fra en gave (gift_cards.extra_pages). Bogen
    // skrives så meget længere, og der skal fortælles tilsvarende mere.
    extraPages: integer().notNull().default(0),
    // Formen fastlægges med opsætningsflowet (#13).
    recipientInfo: jsonb(),
    status: text().$type<BookStatus>().notNull().default('draft'),
    // Udfases: næste trin udledes nu af book_setup_steps. Læses og skrives ikke
    // længere og fjernes i en senere migration.
    setupStep: text().$type<SetupStep>(),
    // Bogens sprog, sendes med i AI-prompten. Uafhængigt af profiles.locale.
    language: text().$type<Locale>().notNull(),
    // Sættes når skrivningen starter, så bogen kan genskabes med samme prompts.
    promptVersion: text(),
    // Brugerens valg efter gennemlæsningen: læses op med egen stemme ('voice')
    // eller en af Storvifys ('text'). Null, før der er valgt.
    readAloud: text().$type<ReadAloud>(),
    // Ida eller Mads, når readAloud er 'text'. Null for egen stemme og for
    // bøger fra før; oplæsningen bruger så Ida.
    stockVoice: text().$type<StockVoice>(),
    // Sat af Stripe-webhooken, når bogen er købt. Null: kun smagsprøven.
    paidAt: timestamp({ withTimezone: true }),
    // Det trin, api'en sidst har målt for bogen (PostHog, kun med samtykke 3).
    // Et nyt trin giver én hændelse. Null: intet målt endnu.
    trackedStage: text().$type<BookStage>(),
    // Sat når skaberen sletter bogen. Bogen skjules for alle med adgang, og
    // workeren sletter den helt efter DELETED_BOOK_PURGE_DAYS.
    deletedAt: timestamp({ withTimezone: true }),
    // Sat, når bogen er givet videre, og fortællerens svar er slettet. Bogen er
    // færdig, uanset hvad der mangler, og ejeren kan ikke ændre den.
    handedOverAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('books_creator_id_idx').on(t.creatorId),
    check('books_status_check', oneOf('status', BookStatusSchema.options)),
    check('books_cover_color_check', oneOf('cover_color', BookCoverColorSchema.options)),
    check('books_language_check', oneOf('language', LocaleSchema.options)),
    // Kolonnen er udfaset og skrives ikke længere, så den kender kun det første trin.
    check('books_setup_step_check', oneOf('setup_step', ['type'])),
    check('books_read_aloud_check', oneOf('read_aloud', ReadAloudSchema.options)),
    check('books_stock_voice_check', oneOf('stock_voice', STOCK_VOICES)),
    check('books_extra_pages_check', sql`${t.extraPages} >= 0`),
    // book_access skrives som rå SQL, fordi tabellen refererer books, og en
    // reference tilbage giver en cirkulær type.
    pgPolicy('books_select_with_access', {
      for: 'select',
      to: authenticatedRole,
      using: sql`exists (select 1 from book_access ba where ba.book_id = ${t.id} and ba.user_id = ${authUid})`,
    }),
  ],
).enableRLS();

/**
 * Hvem har en bog i sit bibliotek. Styrer RLS på bøger og bibliotekstællingen
 * i `can_hold_more_books()`.
 */
export const bookAccess = pgTable(
  'book_access',
  {
    id: uuid().primaryKey().defaultRandom(),
    bookId: uuid()
      .notNull()
      .references(() => books.id, { onDelete: 'cascade' }),
    userId: uuid()
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    role: text().$type<BookRole>().notNull(),
    // Sat når abonnementet ophører og bogen er over den gratis grænse.
    archivedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    unique('book_access_book_id_user_id_key').on(t.bookId, t.userId),
    index('book_access_user_id_idx').on(t.userId),
    check('book_access_role_check', oneOf('role', BookRoleSchema.options)),
    pgPolicy('book_access_select_own', {
      for: 'select',
      to: authenticatedRole,
      using: sql`${t.userId} = ${authUid}`,
    }),
  ],
).enableRLS();
