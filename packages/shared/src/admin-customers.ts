import { z } from 'zod';
import { BookStatusSchema } from './status';
import { GIFT_MESSAGE_MAX, GIFT_NAME_MAX, GiftDeliverySchema, GiftStatusSchema, GiftTimeSchema } from './gift';
import { LocaleSchema } from './locale';
import { AdminThreadSchema } from './support';
import { PurchaseRefundsSchema, RefundReasonSchema, RefundStatusSchema, RefundTargetSchema } from './refunds';

// Kunder og gavekort i admin (#86). Kun for os: api'en kræver en StaffRole.
// Admin viser aldrig interviewsvar, transskriptioner eller bogtekst.

/** Hvorfor vi har givet et gavekort væk uden betaling. */
export const GiftIssueReasonSchema = z.enum(['compensation', 'contest', 'press', 'test']);
export type GiftIssueReason = z.infer<typeof GiftIssueReasonSchema>;

/**
 * Det, vi gør og ændrer i admin, og som står i loggen (admin_actions). At
 * åbne og læse noget logges ikke, kun ændringer.
 */
export const AdminActionSchema = z.enum([
  'gift_issued',
  'gift_resent',
  'gift_cancelled',
  'credit_granted',
  'refund_requested',
  'refund_approved',
  'refund_rejected',
  'thread_replied',
  'thread_closed',
  'thread_reopened',
  'thread_marked_unread',
  'feedback_created',
  'feedback_replied',
  'feedback_archived',
  'feedback_restored',
  'question_created',
  'question_updated',
  'question_archived',
  'question_restored',
  'translation_edited',
  'report_reasonable',
  'report_not_reasonable',
  'thresholds_changed',
  'audio_retried',
  'account_closed_death',
  'handover_deleted',
]);
export type AdminAction = z.infer<typeof AdminActionSchema>;

/** Hvad en handling ramte. */
export const AdminTargetSchema = z.enum([
  'gift_card',
  'customer',
  'refund',
  'support_thread',
  'feedback',
  'question',
  'follow_up_report',
  'chapter_report',
  'follow_up_thresholds',
  'book',
]);
export type AdminTarget = z.infer<typeof AdminTargetSchema>;

export const MoneySchema = z.object({ amount: z.number().int(), currency: z.string() });
export type Money = z.infer<typeof MoneySchema>;

/** Beløb lagt sammen pr. valuta. */
export function addMoney(amounts: Money[]): Money[] {
  const sums = new Map<string, number>();
  for (const { currency, amount } of amounts) sums.set(currency, (sums.get(currency) ?? 0) + amount);
  return [...sums].map(([currency, amount]) => ({ currency, amount }));
}

/** En konto, som den står ved en gave eller i loggen. */
export const AdminPersonSchema = z.object({
  id: z.uuid(),
  name: z.string().nullable(),
  email: z.string().nullable(),
});
export type AdminPerson = z.infer<typeof AdminPersonSchema>;

// ---------------------------------------------------------------- Kunder

/** Filtrene på kundelisten. */
export const AdminCustomerKindSchema = z.enum([
  'paid',
  'gave',
  'redeemed',
  'contacted',
  'anonymous',
  'tester',
]);
export type AdminCustomerKind = z.infer<typeof AdminCustomerKindSchema>;

export const AdminCustomerFilterSchema = z.object({
  // Navn, mail, ordrenummer (SV-1001) eller gavekode.
  q: z.string().trim().max(200).optional(),
  kind: AdminCustomerKindSchema.optional(),
  offset: z.coerce.number().int().min(0).default(0),
});
export type AdminCustomerFilter = z.infer<typeof AdminCustomerFilterSchema>;

export const AdminCustomerSchema = z.object({
  id: z.uuid(),
  name: z.string().nullable(),
  email: z.string().nullable(),
  // Smagsprøve uden konto (anonym Supabase-bruger).
  anonymous: z.boolean(),
  // Har fået et gavekort med grunden "Test". Tæller ikke på overblikket.
  tester: z.boolean(),
  createdAt: z.iso.datetime(),
  lastSignInAt: z.iso.datetime().nullable(),
  // Bøger, kunden selv har skabt (ikke slettede).
  books: z.number().int(),
  // Betalte køb: bøger og gavekort.
  purchases: z.number().int(),
  // Samlet beløb pr. valuta, i mindste enhed.
  spent: z.array(MoneySchema),
  // Tilgængelig kredit pr. valuta, i mindste enhed (docs/DOMAIN.md, "Kredit").
  credit: z.array(MoneySchema).default([]),
});
export type AdminCustomer = z.infer<typeof AdminCustomerSchema>;

export const AdminCustomerListSchema = z.object({
  items: z.array(AdminCustomerSchema),
  total: z.number().int(),
});
export type AdminCustomerList = z.infer<typeof AdminCustomerListSchema>;

/** En bog på kundens side. Kun status og tal, aldrig indholdet. */
export const AdminCustomerBookSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  template: z.string(),
  status: BookStatusSchema,
  // Betalt med et køb eller en gave; null, når bogen ikke er betalt.
  paidBy: z.enum(['purchase', 'gift']).nullable(),
  // Sidetallet med ekstra sider.
  pages: z.number().int(),
  extraPages: z.number().int(),
  // AI-forbrug i USD.
  aiCost: z.number(),
  // Altid null: generation_jobs skrives aldrig. Fjernes sammen med tabellen
  // i næste deploy (M10, #108).
  failedJob: z
    .object({ step: z.string(), error: z.string().nullable(), at: z.iso.datetime() })
    .nullable(),
  createdAt: z.iso.datetime(),
  deletedAt: z.iso.datetime().nullable(),
  // Givet videre, og den, der spørger, må slette den for fortælleren.
  canDeleteForNarrator: z.boolean().default(false),
});
export type AdminCustomerBook = z.infer<typeof AdminCustomerBookSchema>;

/** Et betalt køb: en bog eller et gavekort. */
export const AdminPurchaseSchema = z.object({
  id: z.uuid(),
  kind: z.enum(['book', 'gift']),
  number: z.number().int(),
  // Bogens titel eller gavens modtager.
  title: z.string(),
  paidAt: z.iso.datetime(),
  amount: z.number().int().nullable(),
  currency: z.string().nullable(),
  paymentMethod: z.string().nullable(),
  receiptUrl: z.string().nullable(),
  // Søgning på betalingen i Stripe-dashboardet.
  stripeUrl: z.string().nullable(),
  refunds: PurchaseRefundsSchema,
});
export type AdminPurchase = z.infer<typeof AdminPurchaseSchema>;

// ---------------------------------------------------------------- Gavekort

export const AdminGiftSourceSchema = z.enum(['purchased', 'issued']);
export type AdminGiftSource = z.infer<typeof AdminGiftSourceSchema>;

export const AdminGiftCardSchema = z.object({
  id: z.uuid(),
  code: z.string(),
  number: z.number().int(),
  source: AdminGiftSourceSchema,
  status: GiftStatusSchema,
  recipientName: z.string(),
  recipientEmail: z.string().nullable(),
  fromName: z.string(),
  message: z.string().nullable(),
  delivery: GiftDeliverySchema,
  locale: LocaleSchema,
  extraPages: z.number().int(),
  deliverOn: z.iso.date(),
  deliverTime: GiftTimeSchema,
  purchaser: AdminPersonSchema.nullable(),
  redeemedBy: AdminPersonSchema.nullable(),
  issueReason: GiftIssueReasonSchema.nullable(),
  amount: z.number().int().nullable(),
  currency: z.string().nullable(),
  // Betalt, eller udstedt for et udstedt gavekort.
  paidAt: z.iso.datetime(),
  sentAt: z.iso.datetime().nullable(),
  openedAt: z.iso.datetime().nullable(),
  redeemedAt: z.iso.datetime().nullable(),
  cancelledAt: z.iso.datetime().nullable(),
  expiresOn: z.iso.date(),
});
export type AdminGiftCard = z.infer<typeof AdminGiftCardSchema>;

export const AdminGiftCardFilterSchema = z.object({
  // Kode, modtagerens navn eller mail.
  q: z.string().trim().max(200).optional(),
  status: GiftStatusSchema.optional(),
  source: AdminGiftSourceSchema.optional(),
  offset: z.coerce.number().int().min(0).default(0),
});
export type AdminGiftCardFilter = z.infer<typeof AdminGiftCardFilterSchema>;

export const AdminGiftCardListSchema = z.object({
  items: z.array(AdminGiftCardSchema),
  total: z.number().int(),
});
export type AdminGiftCardList = z.infer<typeof AdminGiftCardListSchema>;

// ---------------------------------------------------------------- Loggen

export const AdminActionEntrySchema = z.object({
  id: z.uuid(),
  action: AdminActionSchema,
  targetType: AdminTargetSchema,
  targetId: z.uuid(),
  reason: GiftIssueReasonSchema.nullable(),
  note: z.string().nullable(),
  // Navn eller mail på den af os, der gjorde det. Null, hvis brugeren er slettet.
  staff: z.string().nullable(),
  customer: AdminPersonSchema.nullable(),
  // Sagsnummeret, når handlingen ramte en sag. Null, hvis sagen er slettet.
  threadNumber: z.number().int().nullable(),
  createdAt: z.iso.datetime(),
});
export type AdminActionEntry = z.infer<typeof AdminActionEntrySchema>;

export const AdminActionListSchema = z.object({
  items: z.array(AdminActionEntrySchema),
  total: z.number().int(),
  // Dem af os, der har handlinger i loggen, til filteret Medarbejder.
  staff: z.array(AdminPersonSchema),
});
export type AdminActionList = z.infer<typeof AdminActionListSchema>;

/** Områderne i loggens filter. Hver handling hører til ét område. */
export const AdminActionAreaSchema = z.enum([
  'gift_card',
  'refund',
  'support_thread',
  'feedback',
  'question',
  'follow_up',
  'book',
]);
export type AdminActionArea = z.infer<typeof AdminActionAreaSchema>;

export const ADMIN_ACTION_AREA: Record<AdminAction, AdminActionArea> = {
  gift_issued: 'gift_card',
  gift_resent: 'gift_card',
  gift_cancelled: 'gift_card',
  credit_granted: 'gift_card',
  refund_requested: 'refund',
  refund_approved: 'refund',
  refund_rejected: 'refund',
  thread_replied: 'support_thread',
  thread_closed: 'support_thread',
  thread_reopened: 'support_thread',
  thread_marked_unread: 'support_thread',
  feedback_created: 'feedback',
  feedback_replied: 'feedback',
  feedback_archived: 'feedback',
  feedback_restored: 'feedback',
  question_created: 'question',
  question_updated: 'question',
  question_archived: 'question',
  question_restored: 'question',
  translation_edited: 'question',
  report_reasonable: 'follow_up',
  report_not_reasonable: 'follow_up',
  thresholds_changed: 'follow_up',
  audio_retried: 'book',
  account_closed_death: 'book',
  handover_deleted: 'book',
};

/** Handlingerne i et område, i samme rækkefølge som AdminActionSchema. */
export const actionsInArea = (area: AdminActionArea): AdminAction[] =>
  AdminActionSchema.options.filter((action) => ADMIN_ACTION_AREA[action] === area);

export const AdminActionPeriodSchema = z.enum(['today', 'week', 'month']);
export type AdminActionPeriod = z.infer<typeof AdminActionPeriodSchema>;

export const AdminActionFilterSchema = z.object({
  // Kundens navn eller mail, sagsnummer (#1042), gavekode eller tekst i noten.
  q: z.string().trim().max(200).optional(),
  area: AdminActionAreaSchema.optional(),
  action: AdminActionSchema.optional(),
  staff: z.uuid().optional(),
  // I dag (dansk tid), seneste 7 eller 30 dage. Uden: alt.
  period: AdminActionPeriodSchema.optional(),
  offset: z.coerce.number().int().min(0).default(0),
});
export type AdminActionFilter = z.infer<typeof AdminActionFilterSchema>;

export const AdminGiftCardDetailSchema = AdminGiftCardSchema.extend({
  actions: z.array(AdminActionEntrySchema),
  // Kunden, et udstedt gavekort blev givet til fra kundens side, ellers null.
  issuedTo: AdminPersonSchema.nullable().default(null),
});
export type AdminGiftCardDetail = z.infer<typeof AdminGiftCardDetailSchema>;

/** Kundens side: alt, kunden har hos os, uden det, de har fortalt. */
export const AdminCustomerDetailSchema = z.object({
  customer: AdminCustomerSchema.extend({
    locale: LocaleSchema,
    // Login-metoderne fra Supabase, fx "email", "google", "apple".
    providers: z.array(z.string()),
  }),
  consents: z.object({
    // Samtykke 1 gives sammen med vilkårene på /welcome.
    story: z.iso.datetime().nullable(),
    voice: z
      .object({ at: z.iso.datetime(), version: z.string(), hasSample: z.boolean() })
      .nullable(),
    analytics: z.object({ at: z.iso.datetime(), version: z.string().nullable() }).nullable(),
  }),
  books: z.array(AdminCustomerBookSchema),
  purchases: z.array(AdminPurchaseSchema),
  gifts: z.object({
    given: z.array(AdminGiftCardSchema),
    redeemed: z.array(AdminGiftCardSchema),
  }),
  threads: z.array(AdminThreadSchema),
  actions: z.array(AdminActionEntrySchema),
  // Om den, der spørger, er superadmin og kan tildele kredit.
  canGrantCredit: z.boolean().default(false),
  // Om kontoen kan lukkes efter et dødsfald af den, der spørger.
  canCloseAfterDeath: z.boolean().default(false),
});
export type AdminCustomerDetail = z.infer<typeof AdminCustomerDetailSchema>;

// ---------------------------------------------------------------- Handlinger

/** Højst så mange tegn i noten på en handling i admin. */
export const ADMIN_NOTE_MAX = 500;

const NoteSchema = z.string().trim().max(ADMIN_NOTE_MAX);

/** Hvad der sker med bøgerne, hvis kontoen lukkes efter et dødsfald. */
export const AdminDeathPreviewSchema = z.object({
  // Færdige bøger, og den, ejeren har valgt i "Del bog". Uden en valgt kan kontoen ikke lukkes.
  ready: z.array(z.object({ bookId: z.uuid(), title: z.string(), heir: AdminPersonSchema.nullable() })),
  // Titlerne på de ufærdige bøger, der slettes med kontoen.
  unfinished: z.array(z.string()),
});
export type AdminDeathPreview = z.infer<typeof AdminDeathPreviewSchema>;

/** Der skal være en færdig bog at give videre, og alle færdige bøger skal have en valgt person. */
export const canCloseForDeath = ({ ready }: AdminDeathPreview): boolean =>
  ready.length > 0 && ready.every(({ heir }) => heir !== null);

/** Noten siger, hvilken dokumentation vi har set. */
export const CloseAfterDeathSchema = z.object({ note: NoteSchema.min(1) });
export type CloseAfterDeath = z.infer<typeof CloseAfterDeathSchema>;

/** Noten siger, hvordan vi ved, at det er fortælleren, der beder om det. */
export const DeleteForNarratorSchema = z.object({ note: NoteSchema.min(1) });
export type DeleteForNarrator = z.infer<typeof DeleteForNarratorSchema>;

/** Højst så mange ekstra sider på et gavekort, vi udsteder i admin. */
export const ISSUED_GIFT_EXTRA_PAGES_MAX = 50;

/** Udsted et gavekort uden betaling. Samme kode, gyldighed, mail og indløsning som et købt. */
export const IssueGiftSchema = z
  .object({
    // Kunden, gaven gives til, så den står på kundens side.
    customerId: z.uuid().nullable(),
    recipientName: z.string().trim().min(1).max(GIFT_NAME_MAX),
    recipientEmail: z.email().trim().toLowerCase().nullable(),
    fromName: z.string().trim().min(1).max(GIFT_NAME_MAX).default('Storvify'),
    message: z.string().trim().max(GIFT_MESSAGE_MAX).nullable(),
    delivery: GiftDeliverySchema,
    // Sproget, mailen og gavekortet skrives på.
    locale: LocaleSchema,
    // Bygges op af trinene i PAGE_STEPS (5 og 10 sider), så mange gange man
    // vil, op til grænsen. Et købt gavekort har kun pakkerne i GIFT_EXTRA_PAGES.
    extraPages: z.number().int().min(0).max(ISSUED_GIFT_EXTRA_PAGES_MAX).multipleOf(5).default(0),
    reason: GiftIssueReasonSchema,
    note: NoteSchema.nullable(),
    // Hvornår mailen sendes (dansk tid). null er med det samme. Default, så
    // admin fra før planlægningen stadig kan udstede.
    schedule: z.object({ deliverOn: z.iso.date(), deliverTime: GiftTimeSchema }).nullable().default(null),
  })
  .superRefine((gift, ctx) => {
    if (gift.delivery === 'email' && !gift.recipientEmail) {
      ctx.addIssue({ code: 'custom', path: ['recipientEmail'], message: 'Mangler mail' });
    }
  });
export type IssueGift = z.infer<typeof IssueGiftSchema>;

/** Højst så mange kroner, en superadmin kan tildele ad gangen. */
export const GRANT_CREDIT_MAX_KR = 5000;

/**
 * Tildel kredit direkte på en kundes konto, uden gavekort og mail. Kun en
 * superadmin. Beløbet er i hele kroner; grunden afgør, hvor længe det gælder.
 */
export const GrantCreditSchema = z.object({
  amount: z.number().int().min(1).max(GRANT_CREDIT_MAX_KR),
  reason: GiftIssueReasonSchema,
  note: NoteSchema.nullable(),
});
export type GrantCredit = z.infer<typeof GrantCreditSchema>;

/** Send gavekortet på mail igen, evt. til en rettet mail. */
export const ResendGiftSchema = z.object({
  recipientEmail: z.email().trim().toLowerCase(),
  note: NoteSchema.min(1),
});
export type ResendGift = z.infer<typeof ResendGiftSchema>;

/** Annullér et gavekort, der ikke er indløst. */
export const CancelGiftSchema = z.object({ note: NoteSchema.min(1) });
export type CancelGift = z.infer<typeof CancelGiftSchema>;

/** Søgning i Stripe-dashboardet på en Checkout-session (test eller live). */
export function stripeDashboardUrl(sessionId: string | null): string | null {
  if (!sessionId) return null;
  const test = sessionId.startsWith('cs_test_') ? '/test' : '';
  return `https://dashboard.stripe.com${test}/search?query=${encodeURIComponent(sessionId)}`;
}

// ---------------------------------------------------------------- Refusioner

export const RefundSchema = z.object({
  id: z.uuid(),
  target: RefundTargetSchema,
  // Ordrenummeret (SV-1001) og bogens titel eller gavens modtager.
  number: z.number().int(),
  title: z.string(),
  customer: AdminPersonSchema.nullable(),
  amount: z.number().int(),
  currency: z.string(),
  // Det, kunden betalte for købet.
  paid: z.number().int(),
  // Hele købet er refunderet, når denne går igennem: bogen låses igen, og et
  // gavekort annulleres.
  full: z.boolean(),
  reason: RefundReasonSchema,
  note: z.string(),
  status: RefundStatusSchema,
  // Null, når refusionen er lavet direkte i Stripe-dashboardet.
  requestedBy: z.string().nullable(),
  decidedBy: z.string().nullable(),
  decisionNote: z.string().nullable(),
  // Stripes forklaring, når refusionen fejlede.
  failureReason: z.string().nullable(),
  createdAt: z.iso.datetime(),
  decidedAt: z.iso.datetime().nullable(),
  succeededAt: z.iso.datetime().nullable(),
});
export type Refund = z.infer<typeof RefundSchema>;

export const RefundFilterSchema = z.object({
  status: RefundStatusSchema.optional(),
  offset: z.coerce.number().int().min(0).default(0),
});
export type RefundFilter = z.infer<typeof RefundFilterSchema>;

export const RefundListSchema = z.object({
  items: z.array(RefundSchema),
  total: z.number().int(),
  // Anmodninger, der venter på en superadmin.
  waiting: z.number().int(),
  // Om den, der spørger, er superadmin og kan godkende.
  canApprove: z.boolean(),
});
export type RefundList = z.infer<typeof RefundListSchema>;
