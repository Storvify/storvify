import { z } from 'zod';
import { BookCoverColorSchema } from './book';

// Adgang til en bog for familien og køberen (docs/DOMAIN.md, "Adgang til en bog").

/** Tokenet i et invitationslink (/invite/{token}). */
export const InviteTokenSchema = z.string().regex(/^[a-z0-9]{24}$/);

export const InviteByEmailSchema = z.object({ email: z.email().trim().toLowerCase() });
export type InviteByEmail = z.infer<typeof InviteByEmailSchema>;

/** Skaberens oversigt på /family: hvem kan læse bogen, og hvad der venter. */
export const BookAccessSchema = z.object({
  // Modtagerne. Skaberen er ikke med.
  people: z.array(
    z.object({
      userId: z.uuid(),
      name: z.string().nullable(),
      email: z.string().nullable(),
      // Køberen af gavekortet, bogen blev lavet med.
      giftBuyer: z.boolean(),
      since: z.iso.datetime(),
      // Skal passe på bogen efter ejeren. Højst én.
      heir: z.boolean().default(false),
    }),
  ),
  // Om ejeren kan vælge det. Default, så en ny app tåler en ældre api.
  canChooseHeir: z.boolean().default(false),
  // Mails, der ikke er brugt endnu.
  invites: z.array(z.object({ id: z.uuid(), email: z.string(), sentAt: z.iso.datetime() })),
  // Det åbne delelink, eller null.
  link: z.object({ id: z.uuid(), token: InviteTokenSchema }).nullable(),
});
export type BookAccess = z.infer<typeof BookAccessSchema>;

/** Det, den inviterede ser på /invite/{token}, før de siger ja. */
export const InvitePreviewSchema = z.object({
  bookId: z.uuid(),
  title: z.string(),
  // Default, så en ny app tåler en api, der endnu ikke sender feltet.
  coverColor: BookCoverColorSchema.default('bordeaux'),
  fromName: z.string().nullable(),
  // Om bogen er færdig. Før det kan modtageren ikke se den endnu.
  ready: z.boolean(),
  // open: kan bruges. own: brugerens egen bog. yours: brugeren har allerede
  // adgang. used/closed: kan ikke bruges.
  state: z.enum(['open', 'own', 'yours', 'used', 'closed']),
});
export type InvitePreview = z.infer<typeof InvitePreviewSchema>;

/** Svaret, når en invitation tages imod: bogen, brugeren nu har adgang til. */
export const AcceptInviteResultSchema = z.object({ bookId: z.uuid() });
export type AcceptInviteResult = z.infer<typeof AcceptInviteResultSchema>;
