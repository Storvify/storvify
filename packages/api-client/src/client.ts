import {
  AcceptInviteResultSchema,
  CreatedFeedbackSchema,
  TranslatedPostSchema,
  type AcceptInviteResult,
  type ArchiveFeedback,
  type ChooseOutline,
  type ChooseStockVoice,
  type AnswerHandover,
  type CloseAccount,
  type ChooseHeir,
  type HandoverOffer,
  type HandoverOption,
  HandoverOfferSchema,
  HandoverOptionSchema,
  type CreatedFeedback,
  type TranslatedPost,
  type TranslatePost,
  AdminActionListSchema,
  AiDraftJobSchema,
  AiDraftStatusSchema,
  type AiDraftJob,
  type AiDraftStatus,
  type RequestAiDraft,
  AdminCustomerDetailSchema,
  AdminCustomerListSchema,
  AdminGiftCardDetailSchema,
  AdminGiftCardListSchema,
  AdminOrderListSchema,
  AdminCampaignListSchema,
  AdminPostCommentListSchema,
  AdminPostCommentSchema,
  AdminCampaignSchema,
  AdminConsentListSchema,
  AdminConsentSchema,
  AdminContentIdeaListSchema,
  AdminContentIdeaSchema,
  AdminPostListSchema,
  AdminPostSchema,
  AdminStockPhotoListSchema,
  AdminStockPhotoSchema,
  AdminBrandAssetListSchema,
  AdminBrandAssetSchema,
  SocialBookListSchema,
  SocialResultsSchema,
  SocialUploadSchema,
  type SetSourcePost,
  type AdminStockPhoto,
  type AdminStockPhotoList,
  type AdminBrandAsset,
  type AdminBrandAssetList,
  type CreateStockPhoto,
  type CreateBrandAsset,
  type RequestPhotoUpload,
  type RequestBrandUpload,
  type UpdateStockPhoto,
  type ReorderLibrary,
  type UpdateBrandAsset,
  type AdminCampaign,
  type AdminCampaignList,
  type AdminPostComment,
  type AdminPostCommentList,
  type ReplyPostComment,
  type AdminConsent,
  type AdminConsentList,
  type AdminContentIdea,
  type AdminContentIdeaList,
  type AdminPost,
  type PostFeedback,
  type AdminPostFilter,
  type AdminPostList,
  type CreateCampaign,
  type CreateConsent,
  type CreateContentIdea,
  type RequestSocialUpload,
  type SavePost,
  type SavePostGroup,
  type SetContentIdeaStatus,
  type SocialBookList,
  type SocialResults,
  type SocialResultsFilter,
  type SocialUpload,
  type AdminActionFilter,
  type AdminActionList,
  type AdminCustomerDetail,
  type AdminCustomerFilter,
  type AdminCustomerList,
  type AdminGiftCardDetail,
  type AdminGiftCardFilter,
  type AdminGiftCardList,
  type AdminOrderFilter,
  type AdminOrderList,
  type CancelGift,
  type GrantCredit,
  AdminDeathPreviewSchema,
  type AdminDeathPreview,
  type CloseAfterDeath,
  type DeleteForNarrator,
  type IssueGift,
  type ResendGift,
  type UpdateAnalyticsConsent,
  AdminMetricsSchema,
  type AdminMetrics,
  AdminAnalyticsSchema,
  type AdminAnalytics,
  AdminCostReportSchema,
  type AdminCostReport,
  RefundListSchema,
  RefundSchema,
  type Refund,
  type RefundFilter,
  type RefundList,
  type RejectRefund,
  type RequestRefund,
  FixedCostSchema,
  type FixedCost,
  type SaveFixedCost,
  type SetCostsFrom,
  BookAccessSchema,
  InvitePreviewSchema,
  type BookAccess,
  type InviteByEmail,
  type InvitePreview,
  AdminFeedbackThreadSchema,
  AdminThreadDetailSchema,
  AdminThreadListSchema,
  AdminFeedbackListSchema,
  AdminFollowUpReportAnswersSchema,
  AdminFollowUpReportListSchema,
  AdminChapterReportListSchema,
  AdminFollowUpStatsSchema,
  AdminFollowUpGuardrailsSchema,
  FollowUpThresholdPreviewSchema,
  SupportUnreadSchema,
  type SendSupportMessage,
  type AdminFeedbackThread,
  type AdminThreadDetail,
  type AdminThreadFilter,
  type AdminThreadList,
  type AdminFeedbackFilter,
  type AdminFeedbackList,
  type AdminFollowUpReportAnswers,
  type AdminFollowUpReportFilter,
  type AdminFollowUpReportList,
  type AdminChapterReportList,
  type AdminFollowUpStats,
  type AdminFollowUpGuardrails,
  type FollowUpThresholdPreview,
  type FollowUpThresholds,
  type ReviewFollowUpReport,
  type SupportUnread,
  type UpdateAdminThread,
  AnswerSchema,
  BookAnswersSchema,
  BookChaptersSchema,
  ChapterRequestSchema,
  BookFactsSchema,
  BookGapsSchema,
  BookMemoriesSchema,
  BookOutlineSchema,
  BookSchema,
  BookSetupSchema,
  DeviceSessionSchema,
  BookStorySchema,
  BookTopicsSchema,
  BookVoiceSchema,
  BookPriceSchema,
  BookSampleSchema,
  BookAudioSchema,
  ChapterTrackSchema,
  type BookAudio,
  type ResolveBlocked,
  type ChapterTrack,
  type ChooseQuestion,
  type ReportFollowUp,
  GiftPreviewSchema,
  PublicGiftSchema,
  GiftsSchema,
  OrdersSchema,
  AppPaymentSchema,
  CheckoutSchema,
  OpenPayerLinkResultSchema,
  PayableBookSchema,
  PayableBooksSchema,
  PayerRequestSchema,
  InterviewAnswerSchema,
  DictationResultSchema,
  type Dictation,
  type DictationResult,
  MyCreditSchema,
  ProfileSchema,
  QuestionBankSchema,
  QuestionSchema,
  TranslateMissingResultSchema,
  TranslationUsageSchema,
  type Answer,
  type Book,
  type BookAnswers,
  type BookChapters,
  type ChapterRequest,
  type CreateChapterReport,
  type CreateChapterRequest,
  type SaveAudioRequest,
  type BookFacts,
  type BookGaps,
  type UpdateGapQuestion,
  type BookMemories,
  type BookOutline,
  type BookSetup,
  type BookStory,
  type BookTemplateId,
  type BookTopics,
  type UpdateTopics,
  type SetTopicShape,
  type BookVoice,
  type StockVoice,
  type BookPrice,
  type BookSample,
  type CreateGift,
  type GiftPreview,
  type PublicGift,
  type Gifts,
  type GiftGreeting,
  type Orders,
  type UpdateGiftDelivery,
  type AppPayment,
  type AppPaymentInput,
  type AskPayer,
  type Checkout,
  type OpenPayerLinkResult,
  type PayableBook,
  type PayableBooks,
  type PayerRequest,
  type CheckoutInput,
  type SampleVoice,
  type CreateBook,
  type CreateCase,
  type CustomerCase,
  type CustomerCaseDetail,
  CustomerCaseSchema,
  CustomerCaseDetailSchema,
  type ReplyCase,
  type SupportAttachment,
  SupportAttachmentSchema,
  type AttachmentUrl,
  AttachmentUrlSchema,
  type CreateFeedback,
  type CreateFeedbackFromMessage,
  type DeviceSession,
  type CreateQuestion,
  type InterviewAnswer,
  type Locale,
  type MyCredit,
  type Profile,
  type Question,
  type QuestionBank,
  type RenameBook,
  type UpdateBookCover,
  type SaveAudioAnswer,
  type SaveSetupStep,
  type SaveTextAnswer,
  type SaveVoiceConsent,
  type SaveVoiceSample,
  type UpdateFact,
  type TranslateMissingResult,
  type TranslationUsage,
  type UpdateAnswer,
  type UpdateDisplay,
  type UpdateLocale,
  type UpdateName,
  type UpdateProfile,
  type UpdateQuestion,
  type UpdateTranslation,
} from '@storvify/shared';
import { z } from 'zod';

export interface ApiClientOptions {
  baseUrl: string;
  /** Returnerer access token (Supabase-session). Kaldes før hvert request. */
  getToken?: () => Promise<string | null | undefined> | string | null | undefined;
  fetch?: typeof fetch;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: unknown,
  ) {
    super(`API request failed with status ${status}`);
    this.name = 'ApiError';
  }
}

/** Om fejlen er et svar fra api'en med en af de statuskoder. */
export function hasStatus(error: unknown, ...statuses: number[]): error is ApiError {
  return error instanceof ApiError && statuses.includes(error.status);
}

/**
 * Et nej fra api'en (4xx, fx 404 for en bog, man ikke har adgang til). Det
 * giver samme svar igen, så det prøves ikke igen, og siden kan vise det med
 * det samme i stedet for at loade. 408 og 429 kan gå næste gang.
 */
export function refused(error: unknown): error is ApiError {
  return error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 408 && error.status !== 429;
}

/** Filter til en query string. Tomme værdier udelades. */
function query(filter: Record<string, string | number | boolean | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filter)) {
    if (value !== undefined && value !== '') params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : '';
}

export function createApiClient(options: ApiClientOptions) {
  const doFetch = options.fetch ?? globalThis.fetch.bind(globalThis);

  async function request<T>(
    schema: z.ZodType<T>,
    path: string,
    init: RequestInit = {},
  ): Promise<T> {
    const token = await options.getToken?.();
    const headers = new Headers(init.headers);
    headers.set('Accept', 'application/json');
    // Lyd sendes med sin egen Content-Type; alt andet er JSON.
    if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    if (token) headers.set('Authorization', `Bearer ${token}`);

    const res = await doFetch(`${options.baseUrl}${path}`, { ...init, headers });
    const body = res.status === 204 ? undefined : await res.json().catch(() => undefined);
    if (!res.ok) throw new ApiError(res.status, body);
    return schema.parse(body);
  }

  /**
   * Lytter på en Server-Sent Events-strøm og kalder onEvent med hver hændelses
   * type. Afsluttes, når serveren lukker, og kaster, hvis forbindelsen fejler.
   * fetch frem for EventSource, fordi EventSource ikke kan sende tokenet.
   */
  async function listen(
    path: string,
    { signal, onOpen, onEvent }: { signal: AbortSignal; onOpen: () => void; onEvent: (type: string) => void },
  ): Promise<void> {
    const token = await options.getToken?.();
    const headers = new Headers({ Accept: 'text/event-stream' });
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const res = await doFetch(`${options.baseUrl}${path}`, { headers, signal });
    if (!res.ok || !res.body) throw new ApiError(res.status, undefined);
    onOpen();
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    // En hændelse kan komme over flere stykker; den slutter med en tom linje.
    let buffer = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      buffer += value;
      const events = buffer.split(/\r?\n\r?\n/);
      buffer = events.pop()!;
      for (const event of events) {
        const line = event.split(/\r?\n/).find((l) => l.startsWith('event:'));
        onEvent(line ? line.slice('event:'.length).trim() : 'message');
      }
    }
  }

  return {
    orders: {
      list: (): Promise<Orders> => request(OrdersSchema, '/orders'),
    },
    // Familie og køber (docs/DOMAIN.md, "Adgang til en bog").
    access: {
      overview: (bookId: string): Promise<BookAccess> => request(BookAccessSchema, `/books/${encodeURIComponent(bookId)}/access`),
      inviteByEmail: (bookId: string, input: InviteByEmail): Promise<BookAccess> =>
        request(BookAccessSchema, `/books/${encodeURIComponent(bookId)}/invites`, { method: 'POST', body: JSON.stringify(input) }),
      createLink: (bookId: string): Promise<BookAccess> =>
        request(BookAccessSchema, `/books/${encodeURIComponent(bookId)}/invites/link`, { method: 'POST' }),
      revoke: (bookId: string, inviteId: string): Promise<BookAccess> =>
        request(BookAccessSchema, `/books/${encodeURIComponent(bookId)}/invites/${encodeURIComponent(inviteId)}`, { method: 'DELETE' }),
      remove: (bookId: string, userId: string): Promise<BookAccess> =>
        request(BookAccessSchema, `/books/${encodeURIComponent(bookId)}/access/${encodeURIComponent(userId)}`, { method: 'DELETE' }),
      setHeir: (bookId: string, choice: ChooseHeir): Promise<BookAccess> =>
        request(BookAccessSchema, `/books/${encodeURIComponent(bookId)}/heir`, { method: 'PUT', body: JSON.stringify(choice) }),
      preview: (token: string): Promise<InvitePreview> =>
        request(InvitePreviewSchema, `/invites/${encodeURIComponent(token)}`),
      accept: (token: string): Promise<AcceptInviteResult> =>
        request(AcceptInviteResultSchema, `/invites/${encodeURIComponent(token)}/accept`, { method: 'POST' }),
    },
    // En voksen betaler (docs/DOMAIN.md, "En voksen betaler").
    payers: {
      current: (bookId: string): Promise<PayerRequest> =>
        request(PayerRequestSchema, `/books/${encodeURIComponent(bookId)}/payer`),
      ask: (bookId: string, input: AskPayer): Promise<PayerRequest> =>
        request(PayerRequestSchema, `/books/${encodeURIComponent(bookId)}/payer`, { method: 'POST', body: JSON.stringify(input) }),
      withdraw: (bookId: string): Promise<PayerRequest> =>
        request(PayerRequestSchema, `/books/${encodeURIComponent(bookId)}/payer`, { method: 'DELETE' }),
      open: (token: string): Promise<OpenPayerLinkResult> =>
        request(OpenPayerLinkResultSchema, `/payer-links/${encodeURIComponent(token)}/open`, { method: 'POST' }),
      books: (): Promise<PayableBooks> => request(PayableBooksSchema, '/payable-books'),
      book: (bookId: string): Promise<PayableBook> =>
        request(PayableBookSchema, `/payable-books/${encodeURIComponent(bookId)}`),
      decline: (bookId: string): Promise<void> =>
        request(z.undefined(), `/payable-books/${encodeURIComponent(bookId)}/decline`, { method: 'POST' }),
    },
    gifts: {
      list: (): Promise<Gifts> => request(GiftsSchema, '/gifts'),
      checkout: (input: CreateGift): Promise<Checkout> =>
        request(CheckoutSchema, '/gifts/checkout', { method: 'POST', body: JSON.stringify(input) }),
      updateDelivery: (id: string, input: UpdateGiftDelivery): Promise<void> =>
        request(z.undefined(), `/gifts/${encodeURIComponent(id)}/delivery`, { method: 'PATCH', body: JSON.stringify(input) }),
      updateGreeting: (id: string, input: GiftGreeting): Promise<void> =>
        request(z.undefined(), `/gifts/${encodeURIComponent(id)}/greeting`, { method: 'PATCH', body: JSON.stringify(input) }),
      preview: (code: string): Promise<GiftPreview> =>
        request(GiftPreviewSchema, `/gifts/redeem/${encodeURIComponent(code)}`),
      redeem: (code: string): Promise<GiftPreview> =>
        request(GiftPreviewSchema, `/gifts/redeem/${encodeURIComponent(code)}`, { method: 'POST' }),
      // Uden login: landingssiden fra QR-koden.
      publicPreview: (code: string): Promise<PublicGift> =>
        request(PublicGiftSchema, `/gifts/public/${encodeURIComponent(code)}`),
    },
    support: {
      feedback: (input: CreateFeedback): Promise<void> =>
        request(z.undefined(), '/feedback', { method: 'POST', body: JSON.stringify(input) }),
    },
    // Kundens sager under Hjælp.
    cases: {
      create: (input: CreateCase): Promise<CustomerCase> =>
        request(CustomerCaseSchema, '/support/cases', { method: 'POST', body: JSON.stringify(input) }),
      list: (): Promise<CustomerCase[]> => request(z.array(CustomerCaseSchema), '/support/cases'),
      get: (number: number): Promise<CustomerCaseDetail> =>
        request(CustomerCaseDetailSchema, `/support/cases/${encodeURIComponent(number)}`),
      reply: (number: number, input: ReplyCase): Promise<CustomerCaseDetail> =>
        request(CustomerCaseDetailSchema, `/support/cases/${encodeURIComponent(number)}/messages`, {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      // Filen er selve body'en med sin egen Content-Type. Navnet URL-encodes, fordi headere kun må have ASCII.
      upload: (number: number, file: File): Promise<SupportAttachment> =>
        request(SupportAttachmentSchema, `/support/cases/${encodeURIComponent(number)}/attachments`, {
          method: 'POST',
          body: file,
          headers: { 'Content-Type': file.type, 'X-File-Name': encodeURIComponent(file.name) },
        }),
      attachmentUrl: (id: string): Promise<AttachmentUrl> =>
        request(AttachmentUrlSchema, `/support/attachments/${encodeURIComponent(id)}`),
    },
    me: {
      get: (): Promise<Profile> => request(ProfileSchema, '/me'),
      close: (input: CloseAccount): Promise<void> =>
        request(z.undefined(), '/me/close', { method: 'POST', body: JSON.stringify(input) }),
      reopen: (): Promise<Profile> => request(ProfileSchema, '/me/reopen', { method: 'POST' }),
      handoverOptions: (): Promise<HandoverOption[]> => request(z.array(HandoverOptionSchema), '/me/handover-options'),
      handoverOffers: (): Promise<HandoverOffer[]> => request(z.array(HandoverOfferSchema), '/me/handovers'),
      answerHandover: (bookId: string, input: AnswerHandover): Promise<void> =>
        request(z.undefined(), `/me/handovers/${encodeURIComponent(bookId)}`, {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      credit: (): Promise<MyCredit> => request(MyCreditSchema, '/me/credit'),
      update: (input: UpdateProfile): Promise<Profile> =>
        request(ProfileSchema, '/me', { method: 'PATCH', body: JSON.stringify(input) }),
      updateName: (input: UpdateName): Promise<Profile> =>
        request(ProfileSchema, '/me/name', { method: 'PATCH', body: JSON.stringify(input) }),
      // Billedet er selve body'en som JPEG, skåret og skaleret i appen.
      setAvatar: (image: Blob): Promise<Profile> =>
        request(ProfileSchema, '/me/avatar', { method: 'PUT', body: image, headers: { 'Content-Type': 'image/jpeg' } }),
      removeAvatar: (): Promise<Profile> => request(ProfileSchema, '/me/avatar', { method: 'DELETE' }),
      updateLocale: (input: UpdateLocale): Promise<Profile> =>
        request(ProfileSchema, '/me/locale', { method: 'PATCH', body: JSON.stringify(input) }),
      updateDisplay: (input: UpdateDisplay): Promise<Profile> =>
        request(ProfileSchema, '/me/display', { method: 'PATCH', body: JSON.stringify(input) }),
      completeOnboarding: (): Promise<Profile> => request(ProfileSchema, '/me/onboarded', { method: 'POST' }),
      setSourcePost: (input: SetSourcePost): Promise<void> =>
        request(z.undefined(), '/me/source-post', { method: 'POST', body: JSON.stringify(input) }),
      updateAnalyticsConsent: (input: UpdateAnalyticsConsent): Promise<Profile> =>
        request(ProfileSchema, '/me/analytics', { method: 'PATCH', body: JSON.stringify(input) }),
      sessions: (): Promise<DeviceSession[]> => request(z.array(DeviceSessionSchema), '/me/sessions'),
      signOutSession: (id: string): Promise<void> =>
        request(z.undefined(), `/me/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
      signOutOtherSessions: (): Promise<void> =>
        request(z.undefined(), '/me/sessions', { method: 'DELETE' }),
    },
    books: {
      list: (): Promise<Book[]> => request(z.array(BookSchema), '/books'),
      get: (id: string): Promise<Book> => request(BookSchema, `/books/${encodeURIComponent(id)}`),
      create: (input: CreateBook): Promise<Book> =>
        request(BookSchema, '/books', { method: 'POST', body: JSON.stringify(input) }),
      rename: (id: string, input: RenameBook): Promise<Book> =>
        request(BookSchema, `/books/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(input) }),
      updateCover: (id: string, input: UpdateBookCover): Promise<Book> =>
        request(BookSchema, `/books/${encodeURIComponent(id)}/cover`, { method: 'PATCH', body: JSON.stringify(input) }),
      delete: (id: string): Promise<void> =>
        request(z.undefined(), `/books/${encodeURIComponent(id)}`, { method: 'DELETE' }),
      setup: (id: string): Promise<BookSetup> => request(BookSetupSchema, `/books/${encodeURIComponent(id)}/setup`),
      // Emnernes titler på appens sprog, som kan være et andet end bogens.
      story: (id: string, locale: Locale): Promise<BookStory> =>
        request(BookStorySchema, `/books/${encodeURIComponent(id)}/story${query({ locale })}`),
      // Emnekataloget for en bogtype, før bogen er oprettet. 404 når bogtypen
      // ikke har et katalog.
      templateTopics: (templateId: BookTemplateId, locale: Locale): Promise<BookTopics> =>
        request(BookTopicsSchema, `/books/templates/${encodeURIComponent(templateId)}/topics${query({ locale })}`),
      // Emnekataloget til opsætningen og "Ret emner".
      topics: (id: string, locale: Locale): Promise<BookTopics> =>
        request(BookTopicsSchema, `/books/${encodeURIComponent(id)}/topics${query({ locale })}`),
      updateTopics: (id: string, input: UpdateTopics, locale: Locale): Promise<BookTopics> =>
        request(BookTopicsSchema, `/books/${encodeURIComponent(id)}/topics${query({ locale })}`, {
          method: 'PUT',
          body: JSON.stringify(input),
        }),
      setTopicShape: (id: string, input: SetTopicShape, locale: Locale): Promise<BookStory> =>
        request(BookStorySchema, `/books/${encodeURIComponent(id)}/topics/shape${query({ locale })}`, {
          method: 'PUT',
          body: JSON.stringify(input),
        }),
      chooseQuestion: (id: string, topicKey: string, input: ChooseQuestion): Promise<void> =>
        request(z.undefined(), `/books/${encodeURIComponent(id)}/topics/${encodeURIComponent(topicKey)}/question`, {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      facts: (id: string): Promise<BookFacts> => request(BookFactsSchema, `/books/${encodeURIComponent(id)}/facts`),
      startFacts: (id: string): Promise<BookFacts> =>
        request(BookFactsSchema, `/books/${encodeURIComponent(id)}/facts`, { method: 'POST' }),
      updateFact: (id: string, factId: string, input: UpdateFact): Promise<BookFacts> =>
        request(BookFactsSchema, `/books/${encodeURIComponent(id)}/facts/${encodeURIComponent(factId)}`, {
          method: 'PATCH',
          body: JSON.stringify(input),
        }),
      removeFact: (id: string, factId: string): Promise<BookFacts> =>
        request(BookFactsSchema, `/books/${encodeURIComponent(id)}/facts/${encodeURIComponent(factId)}`, { method: 'DELETE' }),
      approveFacts: (id: string): Promise<BookFacts> =>
        request(BookFactsSchema, `/books/${encodeURIComponent(id)}/facts/approve`, { method: 'POST' }),
      gaps: (id: string): Promise<BookGaps> => request(BookGapsSchema, `/books/${encodeURIComponent(id)}/gaps`),
      startGaps: (id: string): Promise<BookGaps> =>
        request(BookGapsSchema, `/books/${encodeURIComponent(id)}/gaps`, { method: 'POST' }),
      updateGap: (id: string, questionId: string, input: UpdateGapQuestion): Promise<BookGaps> =>
        request(BookGapsSchema, `/books/${encodeURIComponent(id)}/gaps/${encodeURIComponent(questionId)}`, {
          method: 'PATCH',
          body: JSON.stringify(input),
        }),
      outline: (id: string): Promise<BookOutline> =>
        request(BookOutlineSchema, `/books/${encodeURIComponent(id)}/outline`),
      retryOutline: (id: string): Promise<BookOutline> =>
        request(BookOutlineSchema, `/books/${encodeURIComponent(id)}/outline`, { method: 'POST' }),
      chooseOutline: (id: string, index: number): Promise<BookOutline> =>
        request(BookOutlineSchema, `/books/${encodeURIComponent(id)}/outline/choose`, {
          method: 'POST',
          body: JSON.stringify({ index } satisfies ChooseOutline),
        }),
      memories: (id: string): Promise<BookMemories> =>
        request(BookMemoriesSchema, `/books/${encodeURIComponent(id)}/memories`),
      chapters: (id: string): Promise<BookChapters> =>
        request(BookChaptersSchema, `/books/${encodeURIComponent(id)}/chapters`),
      approveChapters: (id: string): Promise<BookChapters> =>
        request(BookChaptersSchema, `/books/${encodeURIComponent(id)}/chapters/approve`, { method: 'POST' }),
      // Ønsker om ændringer i ét kapitel. index er kapitlets plads fra 0.
      createRequest: (
        id: string,
        index: number,
        input: CreateChapterRequest,
      ): Promise<ChapterRequest> =>
        request(ChapterRequestSchema, `/books/${encodeURIComponent(id)}/chapters/${encodeURIComponent(index)}/requests`, {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      createAudioRequest: (
        id: string,
        index: number,
        input: SaveAudioRequest,
        audio: Blob,
      ): Promise<ChapterRequest> =>
        request(
          ChapterRequestSchema,
          `/books/${encodeURIComponent(id)}/chapters/${encodeURIComponent(index)}/requests/audio${query({
            durationMs: input.durationMs,
            paragraphId: input.paragraphId ?? undefined,
            notSaid: input.notSaid || undefined,
          })}`,
          { method: 'POST', body: audio, headers: { 'Content-Type': audio.type } },
        ),
      // "Anmeld teksten" om ét afsnit.
      reportChapter: (id: string, index: number, input: CreateChapterReport): Promise<void> =>
        request(z.undefined(), `/books/${encodeURIComponent(id)}/chapters/${encodeURIComponent(index)}/reports`, {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      keepRequest: (id: string, requestId: string): Promise<BookChapters> =>
        request(BookChaptersSchema, `/books/${encodeURIComponent(id)}/chapters/requests/${encodeURIComponent(requestId)}/keep`, {
          method: 'POST',
        }),
      discardRequest: (id: string, requestId: string): Promise<BookChapters> =>
        request(BookChaptersSchema, `/books/${encodeURIComponent(id)}/chapters/requests/${encodeURIComponent(requestId)}/discard`, {
          method: 'POST',
        }),
      voice: (id: string): Promise<BookVoice> => request(BookVoiceSchema, `/books/${encodeURIComponent(id)}/voice`),
      sample: (id: string): Promise<BookSample> => request(BookSampleSchema, `/books/${encodeURIComponent(id)}/sample`),
      // Oplæsningen af hele bogen og et kapitels lyd (docs/superpowers/plans/2026-11-15-bogafspiller.md, fase 0).
      audio: (id: string): Promise<BookAudio> => request(BookAudioSchema, `/books/${encodeURIComponent(id)}/audio`),
      chapterTrack: (id: string, chapterId: string): Promise<ChapterTrack> =>
        request(ChapterTrackSchema, `/books/${encodeURIComponent(id)}/audio/${encodeURIComponent(chapterId)}`),
      // Svaret på et afsnit, der ikke kunne læses op: ny tekst, eller spring det over.
      resolveBlocked: (id: string, chapterId: string, input: ResolveBlocked): Promise<BookAudio> =>
        request(BookAudioSchema, `/books/${encodeURIComponent(id)}/audio/${encodeURIComponent(chapterId)}/blocked`, {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      requestSampleVoice: (id: string, voice: SampleVoice): Promise<BookSample> =>
        request(BookSampleSchema, `/books/${encodeURIComponent(id)}/sample/voices/${encodeURIComponent(voice)}`, { method: 'POST' }),
      checkout: (id: string, input: CheckoutInput = {}): Promise<Checkout> =>
        request(CheckoutSchema, `/books/${encodeURIComponent(id)}/sample/checkout`, { method: 'POST', body: JSON.stringify(input) }),
      pay: (id: string, input: AppPaymentInput): Promise<AppPayment> =>
        request(AppPaymentSchema, `/books/${encodeURIComponent(id)}/sample/payment`, { method: 'POST', body: JSON.stringify(input) }),
      waiveWithdrawal: (id: string): Promise<void> =>
        request(z.undefined(), `/books/${encodeURIComponent(id)}/sample/checkout/waive-withdrawal`, { method: 'POST' }),
      chooseTextOnly: (id: string, voice: StockVoice): Promise<BookVoice> =>
        request(BookVoiceSchema, `/books/${encodeURIComponent(id)}/voice/text`, {
          method: 'POST',
          body: JSON.stringify({ voice } satisfies ChooseStockVoice),
        }),
      giveVoiceConsent: (id: string, input: SaveVoiceConsent): Promise<BookVoice> =>
        request(BookVoiceSchema, `/books/${encodeURIComponent(id)}/voice/consent`, {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      chooseOwnVoice: (id: string): Promise<BookVoice> =>
        request(BookVoiceSchema, `/books/${encodeURIComponent(id)}/voice/own`, { method: 'POST' }),
      saveVoiceSample: (id: string, input: SaveVoiceSample, audio: Blob): Promise<BookVoice> =>
        request(
          BookVoiceSchema,
          `/books/${encodeURIComponent(id)}/voice/sample${query({
            consentVersion: input.consentVersion,
            durationMs: input.durationMs,
          })}`,
          { method: 'POST', body: audio, headers: { 'Content-Type': audio.type } },
        ),
      // "changed", hver gang bogen er ændret, uanset hvorfra (BOOK_CHANGED_CHANNEL).
      events: (
        id: string,
        handlers: { signal: AbortSignal; onOpen: () => void; onChange: () => void },
      ): Promise<void> =>
        listen(`/books/${encodeURIComponent(id)}/events`, {
          signal: handlers.signal,
          onOpen: handlers.onOpen,
          onEvent: (type) => {
            if (type === 'changed') handlers.onChange();
          },
        }),
      // Emnernes titler på appens sprog, som kan være et andet end bogens.
      answers: (id: string, locale: Locale): Promise<BookAnswers> =>
        request(BookAnswersSchema, `/books/${encodeURIComponent(id)}/interview/answers${query({ locale })}`),
      updateAnswer: (id: string, answerId: string, input: UpdateAnswer): Promise<Answer> =>
        request(AnswerSchema, `/books/${encodeURIComponent(id)}/interview/answers/${encodeURIComponent(answerId)}`, {
          method: 'PATCH',
          body: JSON.stringify(input),
        }),
      retryTranscription: (id: string, answerId: string): Promise<void> =>
        request(z.undefined(), `/books/${encodeURIComponent(id)}/interview/answers/${encodeURIComponent(answerId)}/retry`, {
          method: 'POST',
        }),
      saveSetupStep: (id: string, input: SaveSetupStep): Promise<Book> =>
        request(BookSchema, `/books/${encodeURIComponent(id)}/setup`, { method: 'POST', body: JSON.stringify(input) }),
      reportFollowUp: (id: string, followUpId: string, input: ReportFollowUp): Promise<void> =>
        request(z.undefined(), `/books/${encodeURIComponent(id)}/interview/follow-ups/${encodeURIComponent(followUpId)}/report`, {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      saveTextAnswer: (id: string, input: SaveTextAnswer): Promise<InterviewAnswer> =>
        request(InterviewAnswerSchema, `/books/${encodeURIComponent(id)}/interview/answers`, {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      saveAudioAnswer: (
        id: string,
        input: SaveAudioAnswer,
        audio: Blob,
      ): Promise<InterviewAnswer> =>
        request(
          InterviewAnswerSchema,
          // Et minde i Fortæl frit har intet emne.
          `/books/${encodeURIComponent(id)}/interview/answers/audio${query({
            topicKey: input.topicKey ?? undefined,
            followUpId: input.followUpId ?? undefined,
            questionIndex: input.questionIndex ?? undefined,
            reserveQuestionId: input.reserveQuestionId ?? undefined,
            durationMs: input.durationMs,
          })}`,
          { method: 'POST', body: audio, headers: { 'Content-Type': audio.type } },
        ),
      // Diktering i skriv-svaret: teksten kommer tilbage, intet gemmes.
      dictate: (id: string, input: Dictation, audio: Blob): Promise<DictationResult> =>
        request(
          DictationResultSchema,
          `/books/${encodeURIComponent(id)}/interview/dictation${query({
            durationMs: input.durationMs,
          })}`,
          { method: 'POST', body: audio, headers: { 'Content-Type': audio.type } },
        ),
    },
    // Kun for os; api'en kræver en StaffRole.
    admin: {
      metrics: (): Promise<AdminMetrics> => request(AdminMetricsSchema, '/admin/metrics'),
      analytics: (): Promise<AdminAnalytics> => request(AdminAnalyticsSchema, '/admin/metrics/analytics'),
      // Omkostninger, dækningsbidrag og faste udgifter (#107).
      costs: {
        report: (): Promise<AdminCostReport> => request(AdminCostReportSchema, '/admin/costs'),
        addFixed: (input: SaveFixedCost): Promise<FixedCost> =>
          request(FixedCostSchema, '/admin/costs/fixed', { method: 'POST', body: JSON.stringify(input) }),
        updateFixed: (id: string, input: SaveFixedCost): Promise<FixedCost> =>
          request(FixedCostSchema, `/admin/costs/fixed/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(input) }),
        removeFixed: (id: string): Promise<void> =>
          request(z.undefined(), `/admin/costs/fixed/${encodeURIComponent(id)}`, { method: 'DELETE' }),
        setCountsFrom: (input: SetCostsFrom): Promise<void> =>
          request(z.undefined(), '/admin/costs/start', { method: 'PUT', body: JSON.stringify(input) }),
      },
      questions: {
        bank: (): Promise<QuestionBank> => request(QuestionBankSchema, '/admin/questions'),
        create: (input: CreateQuestion): Promise<Question> =>
          request(QuestionSchema, '/admin/questions', {
            method: 'POST',
            body: JSON.stringify(input),
          }),
        update: (id: string, input: UpdateQuestion): Promise<Question> =>
          request(QuestionSchema, `/admin/questions/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body: JSON.stringify(input),
          }),
        retranslate: (id: string, locale: Locale): Promise<Question> =>
          request(QuestionSchema, `/admin/questions/${encodeURIComponent(id)}/translations/${encodeURIComponent(locale)}`, {
            method: 'POST',
          }),
        updateTranslation: (
          id: string,
          locale: Locale,
          input: UpdateTranslation,
        ): Promise<Question> =>
          request(QuestionSchema, `/admin/questions/${encodeURIComponent(id)}/translations/${encodeURIComponent(locale)}`, {
            method: 'PUT',
            body: JSON.stringify(input),
          }),
        translateMissing: (): Promise<TranslateMissingResult> =>
          request(TranslateMissingResultSchema, '/admin/questions/translate-missing', {
            method: 'POST',
          }),
        usage: (): Promise<TranslationUsage> =>
          request(TranslationUsageSchema, '/admin/questions/usage'),
      },
      // Meldinger om bogens tekst.
      chapterReports: {
        list: (filter: Partial<AdminFollowUpReportFilter>): Promise<AdminChapterReportList> =>
          request(AdminChapterReportListSchema, `/admin/chapter-reports${query(filter)}`),
        review: (reportId: string, input: ReviewFollowUpReport): Promise<void> =>
          request(z.undefined(), `/admin/chapter-reports/${encodeURIComponent(reportId)}`, {
            method: 'PATCH',
            body: JSON.stringify(input),
          }),
      },
      // Moderering af AI'ens opfølgende spørgsmål (M9, #103).
      followUps: {
        reports: (filter: Partial<AdminFollowUpReportFilter>): Promise<AdminFollowUpReportList> =>
          request(AdminFollowUpReportListSchema, `/admin/follow-ups/reports${query(filter)}`),
        answers: (reportId: string): Promise<AdminFollowUpReportAnswers> =>
          request(AdminFollowUpReportAnswersSchema, `/admin/follow-ups/reports/${encodeURIComponent(reportId)}/answers`),
        review: (reportId: string, input: ReviewFollowUpReport): Promise<void> =>
          request(z.undefined(), `/admin/follow-ups/reports/${encodeURIComponent(reportId)}`, {
            method: 'PATCH',
            body: JSON.stringify(input),
          }),
        stats: (): Promise<AdminFollowUpStats> =>
          request(AdminFollowUpStatsSchema, '/admin/follow-ups/stats'),
        guardrails: (): Promise<AdminFollowUpGuardrails> =>
          request(AdminFollowUpGuardrailsSchema, '/admin/follow-ups/guardrails'),
        setThresholds: (input: FollowUpThresholds): Promise<void> =>
          request(z.undefined(), '/admin/follow-ups/thresholds', {
            method: 'PUT',
            body: JSON.stringify(input),
          }),
        preview: (input: FollowUpThresholds): Promise<FollowUpThresholdPreview> =>
          request(FollowUpThresholdPreviewSchema, '/admin/follow-ups/thresholds/preview', {
            method: 'POST',
            body: JSON.stringify(input),
          }),
      },
      // Kunder, gavekort og loggen (#86).
      customers: {
        list: (filter: Partial<AdminCustomerFilter>): Promise<AdminCustomerList> =>
          request(AdminCustomerListSchema, `/admin/customers${query(filter)}`),
        get: (id: string): Promise<AdminCustomerDetail> => request(AdminCustomerDetailSchema, `/admin/customers/${encodeURIComponent(id)}`),
        // Kun en superadmin (docs/DOMAIN.md, "Kredit").
        grantCredit: (id: string, input: GrantCredit): Promise<AdminCustomerDetail> =>
          request(AdminCustomerDetailSchema, `/admin/customers/${encodeURIComponent(id)}/credit`, { method: 'POST', body: JSON.stringify(input) }),
        // Kun en superadmin (docs/DOMAIN.md, "Giv bogen videre").
        deathPreview: (id: string): Promise<AdminDeathPreview> =>
          request(AdminDeathPreviewSchema, `/admin/customers/${encodeURIComponent(id)}/death`),
        closeAfterDeath: (id: string, input: CloseAfterDeath): Promise<AdminCustomerDetail> =>
          request(AdminCustomerDetailSchema, `/admin/customers/${encodeURIComponent(id)}/death`, { method: 'POST', body: JSON.stringify(input) }),
        deleteForNarrator: (id: string, bookId: string, input: DeleteForNarrator): Promise<AdminCustomerDetail> =>
          request(AdminCustomerDetailSchema, `/admin/customers/${encodeURIComponent(id)}/books/${encodeURIComponent(bookId)}/delete-for-narrator`, { method: 'POST', body: JSON.stringify(input) }),
      },
      retryBookAudio: (bookId: string): Promise<void> =>
        request(z.undefined(), `/admin/books/${encodeURIComponent(bookId)}/audio/retry`, { method: 'POST' }),
      giftCards: {
        list: (filter: Partial<AdminGiftCardFilter>): Promise<AdminGiftCardList> =>
          request(AdminGiftCardListSchema, `/admin/gift-cards${query(filter)}`),
        price: (): Promise<BookPrice> => request(BookPriceSchema, '/admin/gift-cards/price'),
        get: (id: string): Promise<AdminGiftCardDetail> => request(AdminGiftCardDetailSchema, `/admin/gift-cards/${encodeURIComponent(id)}`),
        issue: (input: IssueGift): Promise<AdminGiftCardDetail> =>
          request(AdminGiftCardDetailSchema, '/admin/gift-cards', { method: 'POST', body: JSON.stringify(input) }),
        resend: (id: string, input: ResendGift): Promise<AdminGiftCardDetail> =>
          request(AdminGiftCardDetailSchema, `/admin/gift-cards/${encodeURIComponent(id)}/resend`, { method: 'POST', body: JSON.stringify(input) }),
        cancel: (id: string, input: CancelGift): Promise<AdminGiftCardDetail> =>
          request(AdminGiftCardDetailSchema, `/admin/gift-cards/${encodeURIComponent(id)}/cancel`, { method: 'POST', body: JSON.stringify(input) }),
      },
      // Vores egne opslag og samtykkerne til at bruge bøger i dem.
      social: {
        posts: (filter: AdminPostFilter): Promise<AdminPostList> =>
          request(AdminPostListSchema, `/admin/social/posts${query(filter)}`),
        createPost: (input: SavePost): Promise<AdminPost> =>
          request(AdminPostSchema, '/admin/social/posts', { method: 'POST', body: JSON.stringify(input) }),
        updatePost: (id: string, input: SavePost): Promise<AdminPost> =>
          request(AdminPostSchema, `/admin/social/posts/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(input) }),
        savePostGroup: (input: SavePostGroup): Promise<AdminPostList> =>
          request(AdminPostListSchema, '/admin/social/post-groups', { method: 'POST', body: JSON.stringify(input) }),
        translate: (text: string): Promise<TranslatedPost> =>
          request(TranslatedPostSchema, '/admin/social/translate', { method: 'POST', body: JSON.stringify({ text } satisfies TranslatePost) }),
        deletePost: (id: string): Promise<void> =>
          request(z.undefined(), `/admin/social/posts/${encodeURIComponent(id)}`, { method: 'DELETE' }),
        setPostFeedback: (id: string, input: PostFeedback): Promise<AdminPost> =>
          request(AdminPostSchema, `/admin/social/posts/${encodeURIComponent(id)}/feedback`, { method: 'PUT', body: JSON.stringify(input) }),
        feedback: (): Promise<AdminPostList> => request(AdminPostListSchema, '/admin/social/feedback'),
        rejectPost: (id: string): Promise<AdminPost> =>
          request(AdminPostSchema, `/admin/social/posts/${encodeURIComponent(id)}/reject`, { method: 'POST' }),
        ideas: (): Promise<AdminContentIdeaList> => request(AdminContentIdeaListSchema, '/admin/social/ideas'),
        createIdea: (input: CreateContentIdea): Promise<AdminContentIdea> =>
          request(AdminContentIdeaSchema, '/admin/social/ideas', { method: 'POST', body: JSON.stringify(input) }),
        setIdeaStatus: (id: string, input: SetContentIdeaStatus): Promise<AdminContentIdea> =>
          request(AdminContentIdeaSchema, `/admin/social/ideas/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(input) }),
        upload: (input: RequestSocialUpload): Promise<SocialUpload> =>
          request(SocialUploadSchema, '/admin/social/uploads', { method: 'POST', body: JSON.stringify(input) }),
        consents: (): Promise<AdminConsentList> => request(AdminConsentListSchema, '/admin/social/consents'),
        createConsent: (input: CreateConsent): Promise<AdminConsent> =>
          request(AdminConsentSchema, '/admin/social/consents', { method: 'POST', body: JSON.stringify(input) }),
        revokeConsent: (id: string): Promise<AdminConsent> =>
          request(AdminConsentSchema, `/admin/social/consents/${encodeURIComponent(id)}/revoke`, { method: 'POST' }),
        books: (q: string): Promise<SocialBookList> => request(SocialBookListSchema, `/admin/social/books${query({ q })}`),
        results: (filter: SocialResultsFilter): Promise<SocialResults> =>
          request(SocialResultsSchema, `/admin/social/results${query(filter)}`),
        campaigns: (): Promise<AdminCampaignList> => request(AdminCampaignListSchema, '/admin/social/campaigns'),
        createCampaign: (input: CreateCampaign): Promise<AdminCampaign> =>
          request(AdminCampaignSchema, '/admin/social/campaigns', { method: 'POST', body: JSON.stringify(input) }),
        updateCampaign: (id: string, input: CreateCampaign): Promise<AdminCampaign> =>
          request(AdminCampaignSchema, `/admin/social/campaigns/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(input) }),
        comments: (): Promise<AdminPostCommentList> => request(AdminPostCommentListSchema, '/admin/social/comments'),
        replyComment: (id: string, input: ReplyPostComment): Promise<AdminPostComment> =>
          request(AdminPostCommentSchema, `/admin/social/comments/${encodeURIComponent(id)}/reply`, { method: 'POST', body: JSON.stringify(input) }),
        dismissComment: (id: string): Promise<AdminPostComment> =>
          request(AdminPostCommentSchema, `/admin/social/comments/${encodeURIComponent(id)}/dismiss`, { method: 'POST' }),
        generateDrafts: (): Promise<void> =>
          request(z.undefined(), '/admin/social/drafts', { method: 'POST' }),
        deleteCampaign: (id: string): Promise<void> =>
          request(z.undefined(), `/admin/social/campaigns/${encodeURIComponent(id)}`, { method: 'DELETE' }),
        photos: (): Promise<AdminStockPhotoList> => request(AdminStockPhotoListSchema, '/admin/social/photos'),
        uploadPhoto: (input: RequestPhotoUpload): Promise<SocialUpload> =>
          request(SocialUploadSchema, '/admin/social/photos/uploads', { method: 'POST', body: JSON.stringify(input) }),
        createPhoto: (input: CreateStockPhoto): Promise<AdminStockPhoto> =>
          request(AdminStockPhotoSchema, '/admin/social/photos', { method: 'POST', body: JSON.stringify(input) }),
        updatePhoto: (id: string, input: UpdateStockPhoto): Promise<AdminStockPhoto> =>
          request(AdminStockPhotoSchema, `/admin/social/photos/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(input) }),
        deletePhoto: (id: string): Promise<void> =>
          request(z.undefined(), `/admin/social/photos/${encodeURIComponent(id)}`, { method: 'DELETE' }),
        swapPhoto: (postId: string): Promise<AdminPost> =>
          request(AdminPostSchema, `/admin/social/posts/${encodeURIComponent(postId)}/swap-photo`, { method: 'POST' }),
        reorderPhotos: (input: ReorderLibrary): Promise<void> =>
          request(z.undefined(), '/admin/social/photos/order', { method: 'PUT', body: JSON.stringify(input) }),
        brandAssets: (): Promise<AdminBrandAssetList> => request(AdminBrandAssetListSchema, '/admin/social/brand-assets'),
        uploadBrandAsset: (input: RequestBrandUpload): Promise<SocialUpload> =>
          request(SocialUploadSchema, '/admin/social/brand-assets/uploads', { method: 'POST', body: JSON.stringify(input) }),
        createBrandAsset: (input: CreateBrandAsset): Promise<AdminBrandAsset> =>
          request(AdminBrandAssetSchema, '/admin/social/brand-assets', { method: 'POST', body: JSON.stringify(input) }),
        updateBrandAsset: (id: string, input: UpdateBrandAsset): Promise<AdminBrandAsset> =>
          request(AdminBrandAssetSchema, `/admin/social/brand-assets/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(input) }),
        reorderBrandAssets: (input: ReorderLibrary): Promise<void> =>
          request(z.undefined(), '/admin/social/brand-assets/order', { method: 'PUT', body: JSON.stringify(input) }),
        startAiDraft: (input: RequestAiDraft): Promise<AiDraftJob> =>
          request(AiDraftJobSchema, '/admin/social/ai-drafts', { method: 'POST', body: JSON.stringify(input) }),
        aiDraft: (jobId: string): Promise<AiDraftStatus> =>
          request(AiDraftStatusSchema, `/admin/social/ai-drafts/${encodeURIComponent(jobId)}`),
      },
      actions: (filter: Partial<AdminActionFilter>): Promise<AdminActionList> =>
        request(AdminActionListSchema, `/admin/actions${query(filter)}`),
      orders: {
        list: (filter: Partial<AdminOrderFilter>): Promise<AdminOrderList> =>
          request(AdminOrderListSchema, `/admin/orders${query(filter)}`),
      },
      refunds: {
        list: (filter: Partial<RefundFilter>): Promise<RefundList> =>
          request(RefundListSchema, `/admin/refunds${query(filter)}`),
        request: (input: RequestRefund): Promise<Refund> =>
          request(RefundSchema, '/admin/refunds', { method: 'POST', body: JSON.stringify(input) }),
        approve: (id: string): Promise<Refund> =>
          request(RefundSchema, `/admin/refunds/${encodeURIComponent(id)}/approve`, { method: 'POST' }),
        reject: (id: string, input: RejectRefund): Promise<Refund> =>
          request(RefundSchema, `/admin/refunds/${encodeURIComponent(id)}/reject`, { method: 'POST', body: JSON.stringify(input) }),
      },
      support: {
        unread: (): Promise<SupportUnread> => request(SupportUnreadSchema, '/admin/support/unread'),
        feedback: (filter: Partial<AdminFeedbackFilter>): Promise<AdminFeedbackList> =>
          request(AdminFeedbackListSchema, `/admin/feedback${query(filter)}`),
        feedbackFromMessage: (messageId: string, input: CreateFeedbackFromMessage): Promise<CreatedFeedback> =>
          request(CreatedFeedbackSchema, `/admin/support/messages/${encodeURIComponent(messageId)}/feedback`, {
            method: 'POST',
            body: JSON.stringify(input),
          }),
        archiveFeedback: (id: string, archived: boolean): Promise<void> =>
          request(z.undefined(), `/admin/feedback/${encodeURIComponent(id)}/archive`, {
            method: 'POST',
            body: JSON.stringify({ archived } satisfies ArchiveFeedback),
          }),
        markFeedbackRead: (id: string): Promise<void> =>
          request(z.undefined(), `/admin/feedback/${encodeURIComponent(id)}/read`, { method: 'POST' }),
        threads: (filter: Partial<AdminThreadFilter>): Promise<AdminThreadList> =>
          request(AdminThreadListSchema, `/admin/threads${query(filter)}`),
        thread: (id: string): Promise<AdminThreadDetail> => request(AdminThreadDetailSchema, `/admin/threads/${encodeURIComponent(id)}`),
        attachmentUrl: (id: string): Promise<AttachmentUrl> =>
          request(AttachmentUrlSchema, `/admin/support/attachments/${encodeURIComponent(id)}`),
        // Et billede til et svar. Filen er selve body'en, som i appens sager.
        uploadAttachment: (threadId: string, file: File): Promise<SupportAttachment> =>
          request(SupportAttachmentSchema, `/admin/threads/${encodeURIComponent(threadId)}/attachments`, {
            method: 'POST',
            body: file,
            headers: { 'Content-Type': file.type, 'X-File-Name': encodeURIComponent(file.name) },
          }),
        updateThread: (id: string, input: UpdateAdminThread): Promise<AdminThreadDetail> =>
          request(AdminThreadDetailSchema, `/admin/threads/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(input) }),
        sendMessage: (id: string, input: SendSupportMessage): Promise<AdminThreadDetail> =>
          request(AdminThreadDetailSchema, `/admin/threads/${encodeURIComponent(id)}/messages`, {
            method: 'POST',
            body: JSON.stringify(input),
          }),
        feedbackThread: (feedbackId: string): Promise<AdminFeedbackThread> =>
          request(AdminFeedbackThreadSchema, `/admin/feedback/${encodeURIComponent(feedbackId)}/thread`),
        // Første svar på en feedback opretter tråden.
        replyToFeedback: (feedbackId: string, input: SendSupportMessage): Promise<AdminThreadDetail> =>
          request(AdminThreadDetailSchema, `/admin/feedback/${encodeURIComponent(feedbackId)}/thread/messages`, {
            method: 'POST',
            body: JSON.stringify(input),
          }),
      },
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
