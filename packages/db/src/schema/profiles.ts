import {
  DEFAULT_LOCALE,
  LocaleSchema,
  TextSizeSchema,
  ThemeSchema,
  type Locale,
  type TextSize,
  type Theme,
} from '@storvify/shared';
import { sql } from 'drizzle-orm';
import { boolean, check, date, pgPolicy, pgTable, text, timestamp, uuid, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { authenticatedRole, authUid, authUsers } from 'drizzle-orm/supabase';
import { createdAt, oneOf, updatedAt } from './columns';
import { posts } from './social';

/** Én række pr. bruger. Oprettes af triggeren `on_auth_user_created`. */
export const profiles = pgTable(
  'profiles',
  {
    id: uuid()
      .primaryKey()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    // Styrer UI, mails og fakturaer. Bogens sprog står på books.language.
    locale: text().$type<Locale>().notNull().default(DEFAULT_LOCALE),
    // Udfyldes ved første login, før brugeren kommer videre i appen.
    name: text(),
    birthDate: date(),
    // Hvornår brugeren sidst accepterede vilkårene (ved at trykke Fortsæt på
    // velkomsten).
    termsAcceptedAt: timestamp({ withTimezone: true }),
    // Samtykke 1, fortællingen (docs/DOMAIN.md, "Samtykke"). Påkrævet: uden det
    // kommer brugeren ikke videre end velkomsten.
    storyConsentAt: timestamp({ withTimezone: true }),
    storyConsentVersion: text(),
    // Valgfrit samtykke til at måle, hvordan appen bruges (docs/DOMAIN.md,
    // "Samtykke"). Null betyder nej. Tilbagetrækning sætter begge til null.
    analyticsConsentAt: timestamp({ withTimezone: true }),
    analyticsConsentVersion: text(),
    // Visning fra indstillinger. Følger brugeren på alle enheder.
    textSize: text().$type<TextSize>().notNull().default('normal'),
    highContrast: boolean().notNull().default(false),
    theme: text().$type<Theme>().notNull().default('light'),
    // Hvornår brugeren gennemførte eller sprang onboardingen i dashboardet
    // over. Null er en ny bruger, der ikke har set den endnu.
    onboardedAt: timestamp({ withTimezone: true }),
    // Stien til profilbilledet i bucket'en avatars ({id}/{uuid}.jpg). Null er
    // intet billede; så vises initialerne. Valgfrit, kun fra indstillinger.
    avatarPath: text(),
    // Opslaget, brugeren kom fra, da kontoen blev oprettet (SOURCE_POST_COOKIE).
    // Kun med et ja til markedsføringscookies på landingen, og kun første gang.
    // Giver salg pr. opslag i admin. Slettes opslaget, bliver det null.
    sourcePostId: uuid().references((): AnyPgColumn => posts.id, { onDelete: 'set null' }),
    // Brugeren har lukket kontoen. Den kan åbnes igen i ACCOUNT_REOPEN_DAYS, og
    // derefter slettes den helt (docs/DOMAIN.md, "Sletning af konto").
    closedAt: timestamp({ withTimezone: true }),
    // Hvornår påmindelsen om sletningen blev sendt.
    closeReminderAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('profiles_locale_check', oneOf('locale', LocaleSchema.options)),
    check('profiles_text_size_check', oneOf('text_size', TextSizeSchema.options)),
    check('profiles_theme_check', oneOf('theme', ThemeSchema.options)),
    pgPolicy('profiles_select_own', {
      for: 'select',
      to: authenticatedRole,
      using: sql`${t.id} = ${authUid}`,
    }),
  ],
).enableRLS();
