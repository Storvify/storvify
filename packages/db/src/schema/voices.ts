import { sql } from 'drizzle-orm';
import { VoiceSampleIssueSchema, type VoiceSampleIssue } from '@storvify/shared';
import { check, integer, pgPolicy, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { authenticatedRole, authUid } from 'drizzle-orm/supabase';
import { createdAt, oneOf, updatedAt } from './columns';
import { profiles } from './profiles';

/**
 * Brugerens stemme (docs/DOMAIN.md, "Stemmen"): samtykke 2 med tidspunkt og
 * tekstversion og stemmeprøven i den private bucket `voice-samples`. Én række
 * pr. bruger. Stemmen hører til brugeren, ikke bogen, så den slettes med
 * kontoen og ikke med en bog. Klonen hos ElevenLabs lever kun i lydjobbet og
 * gemmes ikke her.
 */
export const voices = pgTable(
  'voices',
  {
    userId: uuid()
      .primaryKey()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    consentAt: timestamp({ withTimezone: true }).notNull(),
    consentVersion: text().notNull(),
    // Stien i bucket'en, eller null når prøven er slettet.
    samplePath: text(),
    sampleDurationMs: integer(),
    // Prøven fra interviewet blev afvist i kvalitetstjekket (VoiceSampleIssue),
    // så den klippes ikke igen; brugeren indtaler. Null igen med en ny prøve.
    sampleIssue: text().$type<VoiceSampleIssue>(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('voices_sample_issue_check', oneOf('sample_issue', VoiceSampleIssueSchema.options)),
    pgPolicy('voices_select_own', {
      for: 'select',
      to: authenticatedRole,
      using: sql`${t.userId} = ${authUid}`,
    }),
  ],
).enableRLS();
