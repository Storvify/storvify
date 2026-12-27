import { z } from 'zod';
import { LocaleSchema, type Locale } from './locale';
import { SUPPORT_EMAIL } from './legal';
import { MAIL_APP_URL } from './mail-layout';

/**
 * Feedback og henvendelser fra hjælpesiden. De gemmes hver for sig, så admin
 * kan vise dem på hver sin side (#54).
 */

export const FeedbackTopicSchema = z.enum([
  'conversations',
  'questions',
  'book',
  'audiobook',
  'app',
  'other',
]);
export type FeedbackTopic = z.infer<typeof FeedbackTopicSchema>;

/** Højst så mange tegn i en feedback. */
export const FEEDBACK_MESSAGE_MAX = 5000;

// Mindst ét emne og en tekst er påkrævet. Karakteren (fem ansigter) er fjernet
// fra designet; ældre klienter, der stadig sender den, får den bare fjernet af zod.
export const CreateFeedbackSchema = z.object({
  topics: z.array(FeedbackTopicSchema).min(1).max(FeedbackTopicSchema.options.length),
  message: z.string().trim().min(1).max(FEEDBACK_MESSAGE_MAX),
  mayContact: z.boolean(),
});
export type CreateFeedback = z.infer<typeof CreateFeedbackSchema>;

/**
 * Admin: feedback ud fra en kundes besked i en sag. Teksten er udfyldt med
 * beskeden og kan rettes, så kun det brugbare kommer med.
 */
export const CreateFeedbackFromMessageSchema = CreateFeedbackSchema.omit({ mayContact: true });
export type CreateFeedbackFromMessage = z.infer<typeof CreateFeedbackFromMessageSchema>;

export const ContactTopicSchema = z.enum([
  'book',
  'audiobook',
  'gift',
  'payment',
  'login',
  'other',
]);
export type ContactTopic = z.infer<typeof ContactTopicSchema>;

/** Længste navn på en person: brugerens navn i profilen og i "Skriv til os". */
export const PERSON_NAME_MAX = 100;
/** Længste mailadresse (RFC 5321). */
export const EMAIL_MAX = 254;
/** Længste besked til os: en ny sag eller et svar i en sag. */
export const SUPPORT_MESSAGE_MAX = 5000;

/** Navn og email kan rettes i formularen. Vi svarer på den email, der står her. */
export const CreateContactRequestSchema = z.object({
  name: z.string().trim().min(1).max(PERSON_NAME_MAX),
  email: z.email().max(EMAIL_MAX),
  topic: ContactTopicSchema,
  message: z.string().trim().min(1).max(SUPPORT_MESSAGE_MAX),
});
export type CreateContactRequest = z.infer<typeof CreateContactRequestSchema>;

/**
 * Kontaktformularen på landingen, uden login. website er et felt, mennesker
 * ikke ser; er det udfyldt, er afsenderen en robot.
 */
export const CreatePublicContactSchema = CreateContactRequestSchema.omit({ topic: true }).extend({
  locale: LocaleSchema,
  website: z.string().max(200).default(''),
});
export type CreatePublicContact = z.infer<typeof CreatePublicContactSchema>;

/** Højst så mange af hver slags pr. bruger i timen. */
export const SUPPORT_RATE_LIMIT_PER_HOUR = 10;

/** Højst så mange beskeder fra landingens kontaktformular pr. IP i timen. */
export const PUBLIC_CONTACT_LIMIT_PER_HOUR = 5;

/** Admin: én feedback med den bruger, der skrev den. */
export const AdminFeedbackSchema = z.object({
  id: z.uuid(),
  topics: z.array(FeedbackTopicSchema),
  // Null kun i feedback fra før teksten blev påkrævet.
  message: z.string().nullable(),
  mayContact: z.boolean(),
  locale: LocaleSchema,
  createdAt: z.iso.datetime(),
  readAt: z.iso.datetime().nullable(),
  // Null for feedback fra en mail-sag uden bruger.
  user: z.object({ id: z.uuid(), name: z.string().nullable(), email: z.string().nullable() }).nullable(),
  // Sagen, feedbacken er lavet ud fra i admin. Null for feedback fra appen.
  source: z.object({ threadId: z.uuid(), threadNumber: z.number().int() }).nullable(),
  archivedAt: z.iso.datetime().nullable(),
});
export type AdminFeedback = z.infer<typeof AdminFeedbackSchema>;

/** Arkivér en feedback, eller hent den frem igen. */
export const ArchiveFeedbackSchema = z.object({ archived: z.boolean() });
export type ArchiveFeedback = z.infer<typeof ArchiveFeedbackSchema>;

/** Svaret, når en feedback oprettes ud fra en kundes besked. */
export const CreatedFeedbackSchema = z.object({ id: z.uuid() });
export type CreatedFeedback = z.infer<typeof CreatedFeedbackSchema>;

/** Tal over al feedback, der ikke er arkiveret, uanset filter. */
export const FeedbackStatsSchema = z.object({
  total: z.number().int(),
  unread: z.number().int(),
  mayContact: z.number().int(),
  topics: z.array(z.object({ topic: FeedbackTopicSchema, count: z.number().int() })),
});
export type FeedbackStats = z.infer<typeof FeedbackStatsSchema>;

export const AdminFeedbackListSchema = z.object({
  items: z.array(AdminFeedbackSchema),
  total: z.number().int(),
  stats: FeedbackStatsSchema,
});
export type AdminFeedbackList = z.infer<typeof AdminFeedbackListSchema>;

export const AdminFeedbackFilterSchema = z.object({
  topic: FeedbackTopicSchema.optional(),
  // Kun arkiveret feedback. Ellers vises kun den, der ikke er arkiveret.
  archived: z.stringbool().optional(),
  offset: z.coerce.number().int().min(0).default(0),
});
export type AdminFeedbackFilter = z.infer<typeof AdminFeedbackFilterSchema>;

/** Henvendelsens status i admin, udledt af read_at, handled_at og closed_at. */
export const ContactStatusSchema = z.enum(['new', 'read', 'handled', 'closed']);
export type ContactStatus = z.infer<typeof ContactStatusSchema>;

/** Ulæste til badgen i admin-menuen. */
export const SupportUnreadSchema = z.object({
  feedback: z.number().int(),
  contact: z.number().int(),
});
export type SupportUnread = z.infer<typeof SupportUnreadSchema>;

/** Antal rækker pr. side i admin. */
export const ADMIN_PAGE_SIZE = 50;

/**
 * Hvor en tråd startede: "Skriv til os", vores svar på en feedback, eller en
 * mail sendt direkte til support@.
 */
export const SupportThreadOriginSchema = z.enum(['contact', 'feedback', 'mail']);
export type SupportThreadOrigin = z.infer<typeof SupportThreadOriginSchema>;

/** Admin: én tråd med en kunde. Status udledes af read_at og handled_at. */
export const AdminThreadSchema = z.object({
  id: z.uuid(),
  number: z.number().int(),
  origin: SupportThreadOriginSchema,
  subject: z.string(),
  customerEmail: z.string(),
  customerName: z.string().nullable(),
  // Null, når mailen ikke matcher en bruger.
  userId: z.uuid().nullable(),
  // Kun tråde fra "Skriv til os" har et emne.
  topic: ContactTopicSchema.nullable(),
  // Kundens sprog, når vi kender det.
  locale: LocaleSchema.nullable(),
  // Starten af den seneste besked.
  preview: z.string(),
  lastMessageAt: z.iso.datetime(),
  createdAt: z.iso.datetime(),
  readAt: z.iso.datetime().nullable(),
  handledAt: z.iso.datetime().nullable(),
  closedAt: z.iso.datetime().nullable(),
});
export type AdminThread = z.infer<typeof AdminThreadSchema>;

// Samme regel som api'ens filter: lukket vinder over ulæst, der vinder over
// besvaret, der vinder over læst. Så kan en besvaret sag sættes tilbage til ulæst.
export function contactStatusOf(
  thread: Pick<AdminThread, 'closedAt' | 'readAt' | 'handledAt'>,
): ContactStatus {
  if (thread.closedAt) return 'closed';
  if (!thread.readAt) return 'new';
  return thread.handledAt ? 'handled' : 'read';
}

export const AdminThreadListSchema = z.object({
  items: z.array(AdminThreadSchema),
  total: z.number().int(),
});
export type AdminThreadList = z.infer<typeof AdminThreadListSchema>;

/** Kilder, der kan filtreres på under Henvendelser. Feedback-tråde vises under Feedback. */
export const ThreadOriginFilterSchema = SupportThreadOriginSchema.exclude(['feedback']);
export type ThreadOriginFilter = z.infer<typeof ThreadOriginFilterSchema>;

export const AdminThreadFilterSchema = z.object({
  status: ContactStatusSchema.optional(),
  topic: ContactTopicSchema.optional(),
  origin: ThreadOriginFilterSchema.optional(),
  // Fritekst: sagsnummer (med eller uden #), navn, mail, emne eller tekst i en besked.
  q: z.string().trim().max(200).optional(),
  offset: z.coerce.number().int().min(0).default(0),
});
export type AdminThreadFilter = z.infer<typeof AdminThreadFilterSchema>;

/**
 * Markér læst eller ulæst, eller luk og genåbn. Besvaret kan ikke sættes i
 * hånden: den sættes af et sendt svar og nulstilles, når kunden skriver igen.
 */
export const UpdateAdminThreadSchema = z
  .object({ read: z.boolean(), closed: z.boolean() })
  .partial()
  .refine((input) => Object.keys(input).length > 0);
export type UpdateAdminThread = z.infer<typeof UpdateAdminThreadSchema>;

export const SupportMessageDirectionSchema = z.enum(['in', 'out']);
export type SupportMessageDirection = z.infer<typeof SupportMessageDirectionSchema>;

/**
 * Indgående beskeder er modtaget. Udgående er gemt (sending), sendt af Brevo
 * eller fejlet hos Brevo.
 */
export const SupportMessageStatusSchema = z.enum(['received', 'sending', 'sent', 'failed']);
export type SupportMessageStatus = z.infer<typeof SupportMessageStatusSchema>;

/** Privat bucket til filer, kunden vedhæfter i en sag: `{trådId}/{vedhæftningsId}`. */
export const SUPPORT_ATTACHMENT_BUCKET = 'support-attachments';
/** Grænserne gælder både i api'en og i bucket'en (migrationen). */
export const SUPPORT_ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;
export const SUPPORT_ATTACHMENTS_PER_MESSAGE = 3;
/** Højst så mange uploads pr. kunde i timen, så bucket'en ikke kan fyldes. */
export const SUPPORT_ATTACHMENT_UPLOADS_PER_HOUR =
  SUPPORT_ATTACHMENTS_PER_MESSAGE * SUPPORT_RATE_LIMIT_PER_HOUR;
export const SupportAttachmentMimeSchema = z.enum([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'application/pdf',
]);
export type SupportAttachmentMime = z.infer<typeof SupportAttachmentMimeSchema>;
/**
 * Billeder, vi selv kan sende til kunden fra admin. Kun dem, Brevo kan
 * vedhæfte en mail (ikke webp og heic).
 */
export const StaffAttachmentMimeSchema = z.enum(['image/jpeg', 'image/png']);

export const SupportAttachmentSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  mimeType: SupportAttachmentMimeSchema,
  size: z.number().int(),
});
export type SupportAttachment = z.infer<typeof SupportAttachmentSchema>;

/** En signeret URL til en vedhæftning. Virker kort tid. */
export const AttachmentUrlSchema = z.object({ url: z.string() });
export type AttachmentUrl = z.infer<typeof AttachmentUrlSchema>;

export const SupportMessageSchema = z.object({
  id: z.uuid(),
  direction: SupportMessageDirectionSchema,
  status: SupportMessageStatusSchema,
  fromEmail: z.string(),
  fromName: z.string().nullable(),
  subject: z.string(),
  // Det nye i beskeden, uden citeret tidligere mail.
  text: z.string(),
  // Hele teksten, når der er skrællet et citat af. Ellers null.
  fullText: z.string().nullable(),
  // Navn eller mail på den af os, der sendte en udgående besked.
  sentBy: z.string().nullable(),
  createdAt: z.iso.datetime(),
  attachments: z.array(SupportAttachmentSchema),
  // Feedbacken, en af os har lavet ud fra beskeden. Kun i admin.
  feedbackId: z.uuid().nullable(),
});
export type SupportMessage = z.infer<typeof SupportMessageSchema>;

export const AdminThreadDetailSchema = AdminThreadSchema.extend({
  messages: z.array(SupportMessageSchema),
});
export type AdminThreadDetail = z.infer<typeof AdminThreadDetailSchema>;

/** Tråden for en feedback, hvis vi har svaret på den. */
export const AdminFeedbackThreadSchema = z.object({ thread: AdminThreadDetailSchema.nullable() });
export type AdminFeedbackThread = z.infer<typeof AdminFeedbackThreadSchema>;

/** Højst så mange tegn i emnet og teksten på et svar fra admin. */
export const SUPPORT_SUBJECT_MAX = 200;
export const SUPPORT_REPLY_MAX = 20000;

export const SendSupportMessageSchema = z.object({
  subject: z.string().trim().min(1).max(SUPPORT_SUBJECT_MAX),
  body: z.string().trim().min(1).max(SUPPORT_REPLY_MAX),
  // Billeder uploadet til tråden fra admin, sendt med svaret.
  attachmentIds: z.array(z.uuid()).max(SUPPORT_ATTACHMENTS_PER_MESSAGE).optional(),
});
export type SendSupportMessage = z.infer<typeof SendSupportMessageSchema>;

// Emnet, editoren foreslår, på brugerens sprog. Sagsnummeret står i emnet, så
// brugeren kan henvise til det, og så svar kan findes igen (#58).
const replySubjects: Record<Locale, { contact: string; feedback: string }> = {
  da: { contact: 'Din henvendelse #{number}', feedback: 'Din feedback til Storvify' },
  en: { contact: 'Your enquiry #{number}', feedback: 'Your feedback to Storvify' },
};

export function supportReplySubject(
  locale: Locale,
  kind: 'contact' | 'feedback',
  number?: number,
): string {
  return replySubjects[locale][kind].replace('{number}', String(number ?? ''));
}

/**
 * Mail fra Cloudflare-Workeren til POST /inbound-mail. Kontrakten deles med
 * apps/mail.
 */
export const InboundMailSchema = z.object({
  to: z.string(),
  from: z.string(),
  fromName: z.string().nullable(),
  subject: z.string(),
  text: z.string(),
  html: z.string().nullable(),
  messageId: z.string().min(1),
  inReplyTo: z.string().nullable(),
  references: z.array(z.string()),
  // Cloudflare bekræftede afsenderen (DMARC, apps/mail). Mangler feltet (en mail
  // fra før, der ventede i Workerens kø), er afsenderen ikke bekræftet.
  senderVerified: z.boolean().default(false),
});
export type InboundMail = z.infer<typeof InboundMailSchema>;

/**
 * Tokenet i reply-adressen (support+<token>@storvify.com). Vi sender ikke
 * længere med den adresse, men mails sendt før 19/11 har den, så svar på dem
 * finder stadig tråden. Kun a-z og 0-9, fordi mailklienter kan lave store
 * bogstaver om til små.
 */
export const REPLY_TOKEN_PATTERN = /^[a-z0-9]{12}$/;

export function replyAddress(token: string): string {
  const [local, domain] = SUPPORT_EMAIL.split('@');
  return `${local}+${token}@${domain}`;
}

/** Tokenet fra en reply-adresse, eller null. Tåler navn og vinkelparenteser. */
export function parseReplyToken(to: string): string | null {
  const [local, domain] = SUPPORT_EMAIL.split('@');
  const match = new RegExp(`${local}\\+([a-z0-9]+)@${domain!.replace('.', '\\.')}`, 'i').exec(to);
  const token = match?.[1]?.toLowerCase() ?? null;
  return token && REPLY_TOKEN_PATTERN.test(token) ? token : null;
}

/** Message-ID uden vinkelparenteser og mellemrum, så de kan sammenlignes. */
export function normalizeMessageId(id: string): string {
  return id.trim().replace(/^<|>$/g, '');
}

/**
 * Kundens sager under Hjælp: henvendelser og mails til support@ fra kundens
 * login-mail. Tråde om en feedback vises ikke. Status: lukket, hvis vi har
 * lukket den; ellers venter kunden på os, hvis seneste synlige besked er
 * kundens, og er besvaret, hvis den er vores.
 */
export const CaseStatusSchema = z.enum(['waiting', 'answered', 'closed']);
export type CaseStatus = z.infer<typeof CaseStatusSchema>;

export const CustomerCaseSchema = z.object({
  number: z.number().int(),
  subject: z.string(),
  // Kun sager fra "Skriv til os" har et emne.
  topic: ContactTopicSchema.nullable(),
  status: CaseStatusSchema,
  // Der er et svar fra os, kunden ikke har set.
  unread: z.boolean(),
  createdAt: z.iso.datetime(),
  lastMessageAt: z.iso.datetime(),
});
export type CustomerCase = z.infer<typeof CustomerCaseSchema>;

/** En besked, som kunden ser den: kun teksten, vores vises som "Storvify". */
export const CustomerCaseMessageSchema = z.object({
  id: z.uuid(),
  direction: SupportMessageDirectionSchema,
  // Fornavnet på den medarbejder, der skrev vores svar. Aldrig mailen. Default,
  // så en ny app kan læse svar fra en api, der endnu ikke sender feltet.
  staffName: z.string().nullable().default(null),
  text: z.string(),
  createdAt: z.iso.datetime(),
  attachments: z.array(SupportAttachmentSchema),
});
export type CustomerCaseMessage = z.infer<typeof CustomerCaseMessageSchema>;

export const CustomerCaseDetailSchema = CustomerCaseSchema.extend({
  messages: z.array(CustomerCaseMessageSchema),
});
export type CustomerCaseDetail = z.infer<typeof CustomerCaseDetailSchema>;

/** En ny sag fra "Skriv til os". Samme felter som den gamle POST /contact. */
export const CreateCaseSchema = CreateContactRequestSchema;
export type CreateCase = CreateContactRequest;

/** Kundens svar i en sag, med op til tre uploadede vedhæftninger. */
export const ReplyCaseSchema = z.object({
  body: z.string().trim().min(1).max(SUPPORT_MESSAGE_MAX),
  attachmentIds: z.array(z.uuid()).max(SUPPORT_ATTACHMENTS_PER_MESSAGE).default([]),
});
export type ReplyCase = z.infer<typeof ReplyCaseSchema>;

/**
 * Sagens side i appen. Står i mails, så den må ikke ændres uden en omdirigering.
 * Altid den rigtige app: kunden kan ikke nå localhost, når vi svarer lokalt.
 */
export function caseUrl(number: number): string {
  return `${MAIL_APP_URL}/help/cases/${number}`;
}
