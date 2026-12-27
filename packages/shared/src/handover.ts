import { z } from 'zod';
import { BookCoverColorSchema } from './book';

/** Slået fra, til juristen har svaret (specs/2026-12-26-giv-bogen-videre-design.md). */
export const HANDOVER_ENABLED: boolean = false;

/** Versionen af teksten ved fluebenet (`handover.consent` og `handoverDetails`). Ny tekst, ny version. */
export const HANDOVER_CONSENT_VERSION = '3';

/** Versionen af teksten ved fluebenet (`heir.consent` og `handoverDetails`). Ny tekst, ny version. */
export const HEIR_CONSENT_VERSION = '2';

/** Hvem der skal passe på bogen efter ejeren, eller null for ingen. */
export const ChooseHeirSchema = z.union([
  z.object({ userId: z.uuid(), consentVersion: z.literal(HEIR_CONSENT_VERSION) }),
  z.object({ userId: z.null() }),
]);
export type ChooseHeir = z.infer<typeof ChooseHeirSchema>;

/** En færdig bog, der kan gives videre, og dem, der kan få den. */
export const HandoverOptionSchema = z.object({
  bookId: z.uuid(),
  title: z.string(),
  people: z
    .array(
      z.object({
        userId: z.uuid(),
        name: z.string().nullable(),
        email: z.string().nullable(),
        // Valgt i "Del bog". Default, så en ny app tåler en ældre api.
        heir: z.boolean().default(false),
      }),
    )
    .min(1),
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

/** Valgene, når kontoen slettes, pr. bog: hvem der får den, eller null for "slet den også". */
export type HandoverChoices = Record<string, string | null>;

/** Valgene, ejeren allerede har truffet i "Del bog". */
export const heirChoices = (options: HandoverOption[]): HandoverChoices =>
  Object.fromEntries(
    options.flatMap(({ bookId, people }) => {
      const heir = people.find((person) => person.heir);
      return heir ? [[bookId, heir.userId]] : [];
    }),
  );

/** Bøgerne, der gives videre, som api'en skal have dem. */
export const chosenHandovers = (choices: HandoverChoices): { bookId: string; toUserId: string }[] =>
  Object.entries(choices).flatMap(([bookId, toUserId]) => (toUserId ? [{ bookId, toUserId }] : []));

/** Man kan gå videre, når hver bog har et valg, og der er sagt ja, hvis en bog gives videre. */
export const handoverReady = (options: HandoverOption[], choices: HandoverChoices, consent: boolean): boolean =>
  options.every(({ bookId }) => choices[bookId] !== undefined) && (consent || chosenHandovers(choices).length === 0);
