import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AdminBrandAssetList,
  Book,
  AdminStockPhotoList,
  Dictation,
  AppPaymentInput,
  AskPayer,
  CheckoutInput,
  PayerRequest,
  AdminActionFilter,
  AdminCustomerFilter,
  AdminGiftCardFilter,
  AdminOrderFilter,
  AdminPostFilter,
  CreateCampaign,
  CreateConsent,
  CreateContentIdea,
  CreateStockPhoto,
  CreateBrandAsset,
  UpdateStockPhoto,
  UpdateBrandAsset,
  SavePost,
  SavePostGroup,
  PostFeedback,
  SetContentIdeaStatus,
  SocialResultsFilter,
  CancelGift,
  CloseAccount,
  CloseAfterDeath,
  DeleteForNarrator,
  GrantCredit,
  IssueGift,
  ResendGift,
  BookAccess,
  ChooseHeir,
  InviteByEmail,
  CreateGift,
  UpdateGiftDelivery,
  GiftGreeting,
  AdminThreadFilter,
  AdminFeedbackFilter,
  AdminFollowUpReportFilter,
  FollowUpReportVerdict,
  CreateChapterReport,
  FollowUpThresholds,
  SaveFixedCost,
  SetCostsFrom,
  UpdateAdminThread,
  CreateBook,
  CreateCase,
  ReplyCase,
  CreateFeedback,
  CreateFeedbackFromMessage,
  CreateQuestion,
  Locale,
  RenameBook,
  UpdateBookCover,
  SaveAudioAnswer,
  SaveSetupStep,
  SaveTextAnswer,
  SendSupportMessage,
  SaveVoiceConsent,
  SaveVoiceSample,
  SampleVoice,
  StockVoice,
  UpdateAnswer,
  UpdateAnalyticsConsent,
  UpdateDisplay,
  UpdateFact,
  UpdateGapQuestion,
  UpdateLocale,
  UpdateName,
  UpdateProfile,
  Profile,
  UpdateQuestion,
  UpdateTranslation,
  UpdateTopics,
  TopicShape,
  BookStory,
  ReportFollowUp,
  BookTemplateId,
  RefundFilter,
  RejectRefund,
  RequestRefund,
  RequestAiDraft,
  ResolveBlocked,
} from '@storvify/shared';
import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { ApiError, type ApiClient } from './client';
import { queryKeys } from './query-keys';

const ApiClientContext = createContext<ApiClient | null>(null);

export function ApiClientProvider({
  client,
  children,
}: {
  client: ApiClient;
  children: ReactNode;
}) {
  return <ApiClientContext.Provider value={client}>{children}</ApiClientContext.Provider>;
}

export function useApiClient(): ApiClient {
  const client = useContext(ApiClientContext);
  if (!client) throw new Error('useApiClient must be used inside <ApiClientProvider>');
  return client;
}

export function useSendFeedback() {
  const api = useApiClient();
  return useMutation({ mutationFn: (input: CreateFeedback) => api.support.feedback(input) });
}

export function useCases() {
  const api = useApiClient();
  return useQuery({ queryKey: queryKeys.cases.all, queryFn: () => api.cases.list() });
}

// At åbne sagen markerer svarene som læst, så listen hentes igen bagefter.
export function useCase(number: number) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: queryKeys.cases.detail(number),
    queryFn: async () => {
      const detail = await api.cases.get(number);
      void queryClient.invalidateQueries({ queryKey: queryKeys.cases.all, exact: true });
      return detail;
    },
  });
}

export function useCreateCase() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCase) => api.cases.create(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.cases.all, exact: true }),
  });
}

export function useReplyCase(number: number) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ReplyCase) => api.cases.reply(number, input),
    onSuccess: (detail) => {
      queryClient.setQueryData(queryKeys.cases.detail(number), detail);
      void queryClient.invalidateQueries({ queryKey: queryKeys.cases.all, exact: true });
    },
  });
}

export function useUploadCaseAttachment(number: number) {
  const api = useApiClient();
  return useMutation({ mutationFn: (file: File) => api.cases.upload(number, file) });
}

/**
 * Åbner en vedhæftning i en ny fane. Fanen åbnes før kaldet efter den korte
 * URL, ellers blokerer browseren den som popup.
 */
async function openInNewTab(getUrl: () => Promise<{ url: string }>): Promise<void> {
  const tab = window.open('', '_blank');
  try {
    const { url } = await getUrl();
    if (tab) tab.location.href = url;
    else window.location.href = url;
  } catch (error) {
    tab?.close();
    throw error;
  }
}

export function useOpenAttachment() {
  const api = useApiClient();
  return useMutation({ mutationFn: (id: string) => openInNewTab(() => api.cases.attachmentUrl(id)) });
}

export function useUploadAdminAttachment(threadId: string) {
  const api = useApiClient();
  return useMutation({ mutationFn: (file: File) => api.admin.support.uploadAttachment(threadId, file) });
}

export function useOpenAdminAttachment() {
  const api = useApiClient();
  return useMutation({ mutationFn: (id: string) => openInNewTab(() => api.admin.support.attachmentUrl(id)) });
}

export function useProfile(userId: string) {
  const api = useApiClient();
  return useQuery({ queryKey: queryKeys.me(userId), queryFn: () => api.me.get() });
}

export function useMyCredit(userId: string) {
  const api = useApiClient();
  return useQuery({ queryKey: queryKeys.credit(userId), queryFn: () => api.me.credit() });
}

export function useUpdateProfile(userId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateProfile) => api.me.update(input),
    onSuccess: (profile) => queryClient.setQueryData(queryKeys.me(userId), profile),
  });
}

export function useUpdateName(userId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateName) => api.me.updateName(input),
    onSuccess: (profile) => queryClient.setQueryData(queryKeys.me(userId), profile),
  });
}

/** Nyt profilbillede (en JPEG-blob) eller null for at fjerne det. */
export function useUpdateAvatar(userId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (image: Blob | null) => (image ? api.me.setAvatar(image) : api.me.removeAvatar()),
    onSuccess: (profile) => queryClient.setQueryData(queryKeys.me(userId), profile),
  });
}

export function useUpdateLocale(userId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateLocale) => api.me.updateLocale(input),
    onSuccess: (profile) => queryClient.setQueryData(queryKeys.me(userId), profile),
  });
}

export function useUpdateDisplay(userId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateDisplay) => api.me.updateDisplay(input),
    // Valget ses med det samme i hele appen og rulles tilbage, hvis det ikke
    // kan gemmes.
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.me(userId) });
      const previous = queryClient.getQueryData<Profile>(queryKeys.me(userId));
      if (previous) queryClient.setQueryData(queryKeys.me(userId), { ...previous, ...input });
      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context?.previous) queryClient.setQueryData(queryKeys.me(userId), context.previous);
    },
    onSuccess: (profile) => queryClient.setQueryData(queryKeys.me(userId), profile),
  });
}

/** Onboardingen i dashboardet er gennemført eller sprunget over. */
export function useCompleteOnboarding(userId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.me.completeOnboarding(),
    onSuccess: (profile) => queryClient.setQueryData(queryKeys.me(userId), profile),
  });
}

/** Lukker kontoen. Alle enheder er logget ud bagefter, så appen skal også logge ud. */
export function useCloseAccount() {
  const api = useApiClient();
  return useMutation({ mutationFn: (input: CloseAccount) => api.me.close(input) });
}

/** Færdige bøger, der kan gives videre. Hentes på ny, hver gang arket åbnes. */
export function useHandoverOptions(userId: string) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.handoverOptions(userId),
    queryFn: () => api.me.handoverOptions(),
    staleTime: 0,
  });
}

/** Bøger, andre vil give til brugeren. */
export function useHandoverOffers(userId: string) {
  const api = useApiClient();
  return useQuery({ queryKey: queryKeys.handoverOffers(userId), queryFn: () => api.me.handoverOffers() });
}

export function useAnswerHandover(userId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bookId, accept }: { bookId: string; accept: boolean }) => api.me.answerHandover(bookId, { accept }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.handoverOffers(userId) }),
  });
}

/** Åbner en lukket konto igen og henter bøgerne på ny. */
export function useReopenAccount(userId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.me.reopen(),
    onSuccess: (profile) => {
      queryClient.setQueryData(queryKeys.me(userId), profile);
      return queryClient.invalidateQueries();
    },
  });
}

export function useUpdateAnalyticsConsent(userId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateAnalyticsConsent) => api.me.updateAnalyticsConsent(input),
    onSuccess: (profile) => queryClient.setQueryData(queryKeys.me(userId), profile),
  });
}

export function useSessions(userId: string) {
  const api = useApiClient();
  return useQuery({ queryKey: queryKeys.sessions(userId), queryFn: () => api.me.sessions() });
}

/** Logger én anden enhed ud, eller alle andre uden et id. */
export function useSignOutSession(userId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id?: string) => (id ? api.me.signOutSession(id) : api.me.signOutOtherSessions()),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.sessions(userId) }),
  });
}

export function useBooks() {
  const api = useApiClient();
  return useQuery({ queryKey: queryKeys.books.all, queryFn: () => api.books.list() });
}

/**
 * Mens kapitlerne lægges eller skrives, spørges der igen hvert 5. sekund, så
 * siden følger med uden en genindlæsning. Kapitel 1 til smagsprøven skrives
 * også (betalingsmuren), og før det lægges kapitlerne. Der spørges, så længe
 * trinnet er 'writing', også når alle kapitler er skrevet: bogen skifter
 * først til gennemlæsningen lidt efter, og ellers ville siden blive stående
 * (fx på mobil, hvor live-opdateringerne ikke altid når frem).
 */
export function bookRefetchInterval(book: Book | undefined): number | false {
  const writingSample = book?.progress.stage === 'sample' && book.progress.actor === 'storvify';
  return book?.progress.stage === 'outline' || writingSample || book?.progress.stage === 'writing' ? 5000 : false;
}

export function useBook(id: string) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.books.detail(id),
    queryFn: () => api.books.get(id),
    refetchInterval: (query) => bookRefetchInterval(query.state.data),
  });
}

export function useCreateBook() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateBook) => api.books.create(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.books.all }),
  });
}

export function useRenameBook() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: RenameBook & { id: string }) => api.books.rename(id, input),
    onSuccess: (book) => {
      queryClient.setQueryData(queryKeys.books.detail(book.id), book);
      return queryClient.invalidateQueries({ queryKey: queryKeys.books.all });
    },
  });
}

export function useUpdateBookCover() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: UpdateBookCover & { id: string }) => api.books.updateCover(id, input),
    onSuccess: (book) => {
      queryClient.setQueryData(queryKeys.books.detail(book.id), book);
      return queryClient.invalidateQueries({ queryKey: queryKeys.books.all });
    },
  });
}

export function useDeleteBook() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.books.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.books.all }),
  });
}

export function useBookSetup(id: string) {
  const api = useApiClient();
  return useQuery({ queryKey: queryKeys.books.setup(id), queryFn: () => api.books.setup(id) });
}

export function useBookStory(id: string, locale: Locale) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.books.story(id, locale),
    queryFn: () => api.books.story(id, locale),
  });
}

export function useBookTopics(id: string, locale: Locale) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.books.topics(id, locale),
    queryFn: () => api.books.topics(id, locale),
  });
}

// Emnekataloget for en bogtype i opsætningen, før bogen findes.
function templateTopicsQuery(api: ApiClient, templateId: BookTemplateId, locale: Locale) {
  return {
    queryKey: queryKeys.templateTopics(templateId, locale),
    queryFn: () => api.books.templateTopics(templateId, locale),
    retry: false,
    // Hentet lige før emnetrinnet åbner, så det ikke hentes igen med det samme.
    staleTime: 60_000,
  };
}

export function useTemplateTopics(templateId: BookTemplateId, locale: Locale, enabled = true) {
  const api = useApiClient();
  return useQuery({ ...templateTopicsQuery(api, templateId, locale), enabled });
}

// Henter kataloget på forhånd, så opsætningen ved, om bogtypen har et
// emnetrin (404 når den ikke har), og emnetrinnet åbner uden at vente.
export function useLoadTemplateTopics() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return (templateId: BookTemplateId, locale: Locale) =>
    queryClient.fetchQuery(templateTopicsQuery(api, templateId, locale));
}

// Bogens emner ændrer både historien, fremskridtet og kataloget, så hele bogen
// hentes igen.
export function useUpdateTopics(id: string, locale: Locale) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateTopics) => api.books.updateTopics(id, input, locale),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.books.detail(id) }),
  });
}

// Bogen skifter måde at fortælle på. Svaret er historien med de nye
// spørgsmål, så den står med det samme. Resten af bogen hentes igen i
// baggrunden; skiftet venter ikke på det.
export function useSetTopicShape(id: string, locale: Locale) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (shape: TopicShape) => api.books.setTopicShape(id, { shape }, locale),
    onSuccess: (story) => {
      queryClient.setQueryData<BookStory>(queryKeys.books.story(id, locale), story);
      void queryClient.invalidateQueries({ queryKey: queryKeys.books.detail(id) });
    },
  });
}

type ChooseQuestionInput = { topicKey: string; optionKey: string; question: number };

// Det valgte spørgsmål vises med det samme ud fra emnets formuleringer, og
// valget gemmes bagefter. Valgene sendes ét ad gangen (scope), så api'en
// gemmer i samme rækkefølge som skærmen. Fejler det, står det gamle igen.
export function useChooseQuestion(id: string, locale: Locale) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const key = queryKeys.books.story(id, locale);
  return useMutation({
    scope: { id: `choose-question-${id}` },
    // question er emnets hovedspørgsmål, der byttes (0 er det første).
    mutationFn: ({ topicKey, optionKey, question }: ChooseQuestionInput) =>
      api.books.chooseQuestion(id, topicKey, { optionKey, question }),
    onMutate: async ({ topicKey, optionKey, question }: ChooseQuestionInput) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<BookStory>(key);
      if (previous) {
        queryClient.setQueryData<BookStory>(key, {
          ...previous,
          topics: previous.topics.map((topic) => {
            const option = topic.mainQuestions[question]?.options.find((o) => o.key === optionKey);
            if (topic.key !== topicKey || !option) return topic;
            // Spørgsmålet og dets ledetråde skifter sammen. Det første står
            // også i emnets egne felter.
            return {
              ...topic,
              ...(question === 0 ? { question: option.question, prompts: option.prompts } : {}),
              mainQuestions: topic.mainQuestions.map((main, i) =>
                i === question ? { ...main, text: option.question, prompts: option.prompts } : main,
              ),
            };
          }),
        });
      }
      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
    },
  });
}

// Bogens story bible. Mens AI'en læser, spørges der igen, til den er klar.
export function useBookFacts(id: string) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.books.facts(id),
    queryFn: () => api.books.facts(id),
    refetchInterval: (query) => (query.state.data?.status === 'extracting' ? 3000 : false),
  });
}

// Start, ret og godkend ændrer også bogens trin, så hele bogen genhentes.
export function useStartFacts(id: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.books.startFacts(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.books.detail(id) }),
  });
}

export function useUpdateFact(id: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ factId, input }: { factId: string; input: UpdateFact }) =>
      api.books.updateFact(id, factId, input),
    onSuccess: (data) => queryClient.setQueryData(queryKeys.books.facts(id), data),
  });
}

export function useRemoveFact(id: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (factId: string) => api.books.removeFact(id, factId),
    onSuccess: (data) => queryClient.setQueryData(queryKeys.books.facts(id), data),
  });
}

export function useApproveFacts(id: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.books.approveFacts(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.books.detail(id) }),
  });
}

const LIVE_RETRY_MIN_MS = 1000;
const LIVE_RETRY_MAX_MS = 30_000;

/**
 * Holder bogens data friske, mens siden er åben: ved hver ændring af bogen
 * (GET /books/:id/events) hentes det af bogen, siden viser, igen. Så følger
 * fx procenten med, når et svar kommer ind fra workeren, en anden enhed eller
 * en MCP-server. Mistes forbindelsen, prøves igen med stigende pause, og alt
 * hentes igen, fordi en ændring kan være gået tabt imens. Ingen adgang
 * (403/404): der gives op.
 */
export function useBookLiveUpdates(id: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const refresh = () => void queryClient.invalidateQueries({ queryKey: queryKeys.books.detail(id) });
    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, ms);
        signal.addEventListener('abort', () => (clearTimeout(timer), resolve()), { once: true });
      });

    void (async () => {
      let delay = LIVE_RETRY_MIN_MS;
      let reconnecting = false;
      while (!signal.aborted) {
        try {
          await api.books.events(id, {
            signal,
            onOpen: () => {
              delay = LIVE_RETRY_MIN_MS;
              if (reconnecting) refresh();
            },
            onChange: refresh,
          });
        } catch (error) {
          if (error instanceof ApiError && (error.status === 403 || error.status === 404)) return;
        }
        if (signal.aborted) return;
        reconnecting = true;
        await wait(delay);
        delay = Math.min(delay * 2, LIVE_RETRY_MAX_MS);
      }
    })();
    return () => controller.abort();
  }, [api, queryClient, id]);
}

// Svarene pr. emne. Mens et lydsvar skrives ned, spørges der igen, til teksten
// er der, eller til det er fejlet.
export function useBookAnswers(id: string, locale: Locale) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.books.answers(id, locale),
    queryFn: () => api.books.answers(id, locale),
    refetchInterval: (query) =>
      query.state.data?.topics.some((topic) =>
        topic.answers.some((answer) => answer.text === null && !answer.failed),
      )
        ? 5000
        : false,
  });
}

export function useUpdateAnswer(id: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ answerId, input }: { answerId: string; input: UpdateAnswer }) =>
      api.books.updateAnswer(id, answerId, input),
    // Svarene findes pr. sprog, så alle udgaver genhentes.
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.books.answersAll(id) }),
  });
}

export function useRetryTranscription(id: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (answerId: string) => api.books.retryTranscription(id, answerId),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.books.answersAll(id) }),
  });
}

// Bogens oplæsning: brugerens valg og stemmeprøve. Mens prøven klippes ud af
// interviewet, spørges der igen hvert 3. sekund.
export function useBookVoice(id: string) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.books.voice(id),
    queryFn: () => api.books.voice(id),
    refetchInterval: (query) => (query.state.data?.extracting ? 3000 : false),
  });
}

// Valget ændrer bogens trin, så hele bogen genhentes.
export function useChooseTextOnly(id: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (voice: StockVoice) => api.books.chooseTextOnly(id, voice),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.books.voice(id), data);
      return queryClient.invalidateQueries({ queryKey: queryKeys.books.detail(id) });
    },
  });
}

// Samtykket ændrer ikke bogens trin, så kun stemmen opdateres.
export function useGiveVoiceConsent(id: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveVoiceConsent) => api.books.giveVoiceConsent(id, input),
    onSuccess: (data) => queryClient.setQueryData(queryKeys.books.voice(id), data),
  });
}

// Valget ændrer bogens trin, så hele bogen genhentes.
export function useChooseOwnVoice(id: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.books.chooseOwnVoice(id),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.books.voice(id), data);
      return queryClient.invalidateQueries({ queryKey: queryKeys.books.detail(id) });
    },
  });
}

export function useSaveVoiceSample(id: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ input, audio }: { input: SaveVoiceSample; audio: Blob }) =>
      api.books.saveVoiceSample(id, input, audio),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.books.voice(id), data);
      return queryClient.invalidateQueries({ queryKey: queryKeys.books.detail(id) });
    },
  });
}

// Smagsprøven. Mens en teaser laves, eller købet ikke er bekræftet efter
// Stripe, spørges der igen hvert 3. sekund.
export function useBookSample(id: string, { awaitingPayment = false } = {}) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.books.sample(id),
    queryFn: () => api.books.sample(id),
    refetchInterval: (query) => {
      const sample = query.state.data;
      if (!sample) return false;
      const making = sample.tracks.some((track) => track.status === 'queued');
      // Også når Stripe har betalingen, men webhooken ikke er kommet.
      return making || ((awaitingPayment || sample.paymentPending) && !sample.paid) ? 3000 : false;
    },
  });
}

export function useRequestSampleVoice(id: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (voice: SampleVoice) => api.books.requestSampleVoice(id, voice),
    onSuccess: (data) => queryClient.setQueryData(queryKeys.books.sample(id), data),
  });
}

// Brugeren sendes videre til Stripe Checkout med den returnerede URL.
export function useCheckout(id: string) {
  const api = useApiClient();
  return useMutation({ mutationFn: (input?: CheckoutInput) => api.books.checkout(id, input) });
}

// Købet i mobilappen. Svaret åbner Stripes ark, medmindre kreditten betalte det hele.
export function useAppPayment(id: string) {
  const api = useApiClient();
  return useMutation({ mutationFn: (input: AppPaymentInput) => api.books.pay(id, input) });
}

// Fluebenet om fortrydelsesret gemmes på ordren, lige før kortet betales.
export function useWaiveWithdrawal(id: string) {
  const api = useApiClient();
  return useMutation({ mutationFn: () => api.books.waiveWithdrawal(id) });
}

// Hvor mange gange listen hentes, mens vi venter på Stripes webhook.
export const GIFT_PAID_POLLS = 30;

// Køberens betalte gavebeviser og prisen på en bog. Med pollUntilPaid hentes
// listen hvert andet sekund, til gaven med det id er betalt (højst 30 gange).
export function useGifts(options: { pollUntilPaid?: string } = {}) {
  const api = useApiClient();
  const { pollUntilPaid } = options;
  return useQuery({
    queryKey: queryKeys.gifts.all,
    queryFn: () => api.gifts.list(),
    refetchInterval: (query) =>
      pollUntilPaid &&
      !query.state.data?.gifts.some((gift) => gift.id === pollUntilPaid) &&
      query.state.dataUpdateCount < GIFT_PAID_POLLS
        ? 2000
        : false,
  });
}

export function useGiftCheckout() {
  const api = useApiClient();
  return useMutation({ mutationFn: (input: CreateGift) => api.gifts.checkout(input) });
}

// Brugerens betalte køb, bøger og gavekort, til "Ordrer og gaver".
export function useOrders() {
  const api = useApiClient();
  return useQuery({ queryKey: queryKeys.orders, queryFn: () => api.orders.list() });
}

// En gave vises både under Gaver og under Ordrer og gaver.
function refetchGifts(queryClient: ReturnType<typeof useQueryClient>) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.gifts.all, exact: true }),
    queryClient.invalidateQueries({ queryKey: queryKeys.orders }),
  ]);
}

// Køberen flytter en planlagt gave; listerne hentes igen bagefter.
export function useUpdateGiftDelivery(id: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateGiftDelivery) => api.gifts.updateDelivery(id, input),
    onSuccess: () => refetchGifts(queryClient),
  });
}

// Køberen retter hilsenen og afsenderen, før gaven er sendt eller indløst.
export function useUpdateGiftGreeting(id: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: GiftGreeting) => api.gifts.updateGreeting(id, input),
    onSuccess: () => refetchGifts(queryClient),
  });
}

// Gaven bag en kode, før den indløses. En forkert kode giver 404, og det skal
// ikke prøves igen (opslaget er rate-limitet).
export function useGiftPreview(code: string) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.gifts.preview(code),
    queryFn: () => api.gifts.preview(code),
    retry: false,
  });
}

// Gaven bag en kode uden login. 404, 410 og 429 prøves ikke igen.
export function usePublicGift(code: string | null) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.gifts.public(code ?? ''),
    queryFn: () => api.gifts.publicPreview(code!),
    enabled: !!code,
    retry: false,
  });
}

export function useRedeemGift(code: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.gifts.redeem(code),
    onSuccess: (preview) => {
      queryClient.setQueryData(queryKeys.gifts.preview(code), preview);
      void queryClient.invalidateQueries({ queryKey: queryKeys.gifts.all, exact: true });
    },
  });
}

// Bogens tekst til gennemlæsningen.
export function useBookChapters(id: string) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.books.chapters(id),
    queryFn: () => api.books.chapters(id),
    // Mens AI'en arbejder på et ønske, spørges der igen, til forslaget er klar.
    refetchInterval: (query) =>
      query.state.data?.chapters.some((c) => c.request?.status === 'pending') ? 3000 : false,
  });
}

// Et ønske om en ændring i ét kapitel, indtalt eller skrevet.
export function useCreateChapterRequest(id: string, index: number) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    // paragraphId er det markerede afsnit, hvis ønsket gælder ét afsnit.
    mutationFn: (
      input: ({ text: string } | { audio: Blob; durationMs: number }) & { paragraphId?: string; notSaid?: boolean },
    ) =>
      'text' in input
        ? api.books.createRequest(id, index, { wish: input.text, paragraphId: input.paragraphId, notSaid: input.notSaid })
        : api.books.createAudioRequest(
            id,
            index,
            { durationMs: input.durationMs, paragraphId: input.paragraphId, notSaid: input.notSaid },
            input.audio,
          ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.books.chapters(id) }),
  });
}

// "Anmeld teksten" om ét afsnit. Bogen ændres ikke, så intet hentes igen.
export function useReportChapter(id: string) {
  const api = useApiClient();
  return useMutation({
    mutationFn: ({ index, ...input }: CreateChapterReport & { index: number }) =>
      api.books.reportChapter(id, index, input),
  });
}

// Behold eller fortryd et forslag. Svaret er hele teksten.
export function useDecideChapterRequest(id: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ requestId, keep }: { requestId: string; keep: boolean }) =>
      keep ? api.books.keepRequest(id, requestId) : api.books.discardRequest(id, requestId),
    onSuccess: (data) => queryClient.setQueryData(queryKeys.books.chapters(id), data),
    // Et forældet forslag kasseres i api'en, så teksten hentes igen.
    onError: () => queryClient.invalidateQueries({ queryKey: queryKeys.books.chapters(id) }),
  });
}

// Godkendelsen låser teksten og ændrer bogens trin, så hele bogen genhentes.
export function useApproveChapters(id: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.books.approveChapters(id),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.books.chapters(id), data);
      return queryClient.invalidateQueries({ queryKey: queryKeys.books.detail(id) });
    },
  });
}

// Bogens disposition. Mens AI'en foreslår, spørges der igen, til den er klar.
export function useBookOutline(id: string) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.books.outline(id),
    queryFn: () => api.books.outline(id),
    refetchInterval: (query) => (query.state.data?.status === 'drafting' ? 3000 : false),
  });
}

// Valget og et nyt forsøg ændrer bogens trin, så hele bogen genhentes.
export function useRetryOutline(id: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.books.retryOutline(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.books.detail(id) }),
  });
}

export function useChooseOutline(id: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (index: number) => api.books.chooseOutline(id, index),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.books.detail(id) }),
  });
}

// Minderne i en Fortæl frit-bog. Et nyt minde genhenter dem via bogens nøgle.
export function useBookMemories(id: string) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.books.memories(id),
    queryFn: () => api.books.memories(id),
  });
}

// Spørgsmålene til hullerne i Fortæl frit. Mens AI'en læser minderne, spørges
// der igen, til de er klar.
export function useBookGaps(id: string) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.books.gaps(id),
    queryFn: () => api.books.gaps(id),
    refetchInterval: (query) => (query.state.data?.status === 'finding' ? 3000 : false),
  });
}

export function useStartGaps(id: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.books.startGaps(id),
    onSuccess: (data) => queryClient.setQueryData(queryKeys.books.gaps(id), data),
  });
}

export function useUpdateGap(id: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ questionId, input }: { questionId: string; input: UpdateGapQuestion }) =>
      api.books.updateGap(id, questionId, input),
    onSuccess: (data) => queryClient.setQueryData(queryKeys.books.gaps(id), data),
  });
}

// "Passer ikke?" (M9): spørgsmålet forsvinder fra emnet med det samme, og
// emnets spørgsmål hentes igen bagefter, så nye kommer med, når de er klar.
export function useReportFollowUp(id: string, locale: Locale) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const key = queryKeys.books.story(id, locale);
  return useMutation({
    mutationFn: ({ followUpId, input }: { followUpId: string; input: ReportFollowUp }) =>
      api.books.reportFollowUp(id, followUpId, input),
    onMutate: async ({ followUpId }: { followUpId: string; input: ReportFollowUp }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<BookStory>(key);
      if (previous) {
        queryClient.setQueryData<BookStory>(key, {
          ...previous,
          topics: previous.topics.map((topic) => ({
            ...topic,
            followUps: topic.followUps.filter((question) => question.id !== followUpId),
          })),
        });
      }
      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
}

// Et svar ændrer emnernes status og antallet af svar i oversigten.
export function useSaveTextAnswer(id: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveTextAnswer) => api.books.saveTextAnswer(id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.books.detail(id) }),
  });
}

export function useSaveAudioAnswer(id: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ input, audio }: { input: SaveAudioAnswer; audio: Blob }) =>
      api.books.saveAudioAnswer(id, input, audio),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.books.detail(id) }),
  });
}

// Ændrer intet på serveren, så intet skal genhentes.
export function useDictate(id: string) {
  const api = useApiClient();
  return useMutation({
    mutationFn: ({ input, audio }: { input: Dictation; audio: Blob }) =>
      api.books.dictate(id, input, audio),
  });
}

// Bogens detaljer, svar og listen genhentes, så overblikket viser det nye trin.
export function useSaveSetupStep(id: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveSetupStep) => api.books.saveSetupStep(id, input),
    onSuccess: (book) => {
      queryClient.setQueryData(queryKeys.books.detail(id), book);
      return queryClient.invalidateQueries({ queryKey: queryKeys.books.all });
    },
  });
}

export function useAdminMetrics() {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.metrics,
    queryFn: () => api.admin.metrics(),
  });
}

export function useAdminAnalytics() {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.analytics,
    queryFn: () => api.admin.analytics(),
  });
}

export function useAdminCosts() {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.costs,
    queryFn: () => api.admin.costs.report(),
  });
}

/** Tilføj, ret eller slet en fast udgift. Rapporten hentes igen bagefter. */
export function useSaveFixedCost() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: SaveFixedCost }) =>
      id ? api.admin.costs.updateFixed(id, input) : api.admin.costs.addFixed(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.costs }),
  });
}

export function useRemoveFixedCost() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.admin.costs.removeFixed(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.costs }),
  });
}

export function useSetCostsFrom() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SetCostsFrom) => api.admin.costs.setCountsFrom(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.costs }),
  });
}

export function useQuestionBank() {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.questions,
    queryFn: () => api.admin.questions.bank(),
  });
}

export function useCreateQuestion() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateQuestion) => api.admin.questions.create(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.questions }),
  });
}

export function useUpdateQuestion() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateQuestion }) =>
      api.admin.questions.update(id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.questions }),
  });
}

export function useTranslationUsage() {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.translationUsage,
    queryFn: () => api.admin.questions.usage(),
  });
}

// Alle oversættelseskald ændrer banken og bruger DeepL-tegn, så begge hentes igen.
function useTranslationMutation<T, R>(mutationFn: (input: T) => Promise<R>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.questions }),
  });
}

export function useRetranslateQuestion() {
  const api = useApiClient();
  return useTranslationMutation(({ id, locale }: { id: string; locale: Locale }) =>
    api.admin.questions.retranslate(id, locale),
  );
}

export function useUpdateTranslation() {
  const api = useApiClient();
  return useTranslationMutation(
    ({ id, locale, input }: { id: string; locale: Locale; input: UpdateTranslation }) =>
      api.admin.questions.updateTranslation(id, locale, input),
  );
}

export function useTranslateMissing() {
  const api = useApiClient();
  return useTranslationMutation(() => api.admin.questions.translateMissing());
}

// Ulæste til badgen i admin-menuen. Hentes, når vinduet får fokus, og hvert minut.
export function useSupportUnread({ enabled = true }: { enabled?: boolean } = {}) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.supportUnread,
    queryFn: () => api.admin.support.unread(),
    refetchInterval: 60_000,
    enabled,
  });
}

export function useAdminFeedback(filter: Partial<AdminFeedbackFilter>) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.feedback(filter),
    queryFn: () => api.admin.support.feedback(filter),
  });
}

export function useAdminThreads(filter: Partial<AdminThreadFilter>) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.threads(filter),
    queryFn: () => api.admin.support.threads(filter),
  });
}

export function useAdminThread(id: string) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.thread(id),
    queryFn: () => api.admin.support.thread(id),
  });
}

export function useFeedbackThread(feedbackId: string) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.feedbackThread(feedbackId),
    queryFn: () => api.admin.support.feedbackThread(feedbackId),
  });
}

// Admins moderering af AI'ens opfølgende spørgsmål (M9, #103).
export function useAdminFollowUpReports(filter: Partial<AdminFollowUpReportFilter>) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.followUpReports(filter),
    queryFn: () => api.admin.followUps.reports(filter),
  });
}

// Meldinger om bogens tekst.
export function useAdminChapterReports(filter: Partial<AdminFollowUpReportFilter>) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.chapterReports(filter),
    queryFn: () => api.admin.chapterReports.list(filter),
  });
}

export function useReviewChapterReport() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ reportId, verdict }: { reportId: string; verdict: FollowUpReportVerdict }) =>
      api.admin.chapterReports.review(reportId, { verdict }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.chapterReports() }),
  });
}

// Fortællerens svar hentes først, når en melding åbnes.
export function useAdminFollowUpReportAnswers(reportId: string, enabled: boolean) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.followUpReportAnswers(reportId),
    queryFn: () => api.admin.followUps.answers(reportId),
    enabled,
  });
}

export function useAdminFollowUpStats() {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.followUpStats,
    queryFn: () => api.admin.followUps.stats(),
  });
}

// Guardrails (#104): promptens regler, Jevs grænser og loggen.
export function useAdminFollowUpGuardrails() {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.followUpGuardrails,
    queryFn: () => api.admin.followUps.guardrails(),
  });
}

// Hvad nye grænser ville gøre, før de gemmes. Slået fra, til der er ændret noget.
export function useFollowUpThresholdPreview(limits: FollowUpThresholds, enabled: boolean) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.followUpPreview(limits),
    queryFn: () => api.admin.followUps.preview(limits),
    enabled,
  });
}

export function useSetFollowUpThresholds() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (limits: FollowUpThresholds) => api.admin.followUps.setThresholds(limits),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.followUps }),
  });
}

export function useReviewFollowUpReport() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ reportId, verdict }: { reportId: string; verdict: FollowUpReportVerdict }) =>
      api.admin.followUps.review(reportId, { verdict }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.followUps }),
  });
}

/** Arkivér en feedback eller hent den frem. Listen, tallene og badgen hentes igen. */
export function useArchiveFeedback() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, archived }: { id: string; archived: boolean }) => api.admin.support.archiveFeedback(id, archived),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.support }),
  });
}

export function useMarkFeedbackRead() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.admin.support.markFeedbackRead(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.support }),
  });
}

/** Feedback ud fra en kundes besked i en sag. Beskeden får et mærke, og listen under Feedback hentes igen. */
export function useFeedbackFromMessage(messageId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateFeedbackFromMessage) => api.admin.support.feedbackFromMessage(messageId, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.support }),
  });
}

/** Hvor et svar skal hen: en tråd, eller en feedback, hvis første svar opretter tråden. */
export type MessageTarget = { thread: string } | { feedback: string };

/** Sender et svar. Tråden bliver besvaret, så lister og badge hentes igen. */
export function useSendSupportMessage(target: MessageTarget) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SendSupportMessage) =>
      'thread' in target
        ? api.admin.support.sendMessage(target.thread, input)
        : api.admin.support.replyToFeedback(target.feedback, input),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.support }),
  });
}

// Læst og besvaret ændrer lister og badge, så alt under support hentes igen.
export function useUpdateThread() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateAdminThread }) => api.admin.support.updateThread(id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.support }),
  });
}

// Bogens oplæsning. Mens kapitler læses op, eller et forslag er på vej, spørges der igen hvert 5. sekund.
// Uden oplæsning (fejl fra api'en) spørges der ikke igen.
export function useBookAudio(id: string) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.books.audio(id),
    queryFn: () => api.books.audio(id),
    retry: false,
    refetchInterval: (query) =>
      query.state.data?.chapters.some(
        (chapter) => chapter.status === 'queued' || chapter.blocked?.state === 'preparing',
      )
        ? 5000
        : false,
  });
}

// Skaberens svar på et afsnit, der ikke kunne læses op.
export function useResolveBlocked(id: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ chapterId, input }: { chapterId: string; input: ResolveBlocked }) =>
      api.books.resolveBlocked(id, chapterId, input),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.books.audio(id), data);
      void queryClient.invalidateQueries({ queryKey: queryKeys.books.chapters(id) });
      return queryClient.invalidateQueries({ queryKey: queryKeys.books.detail(id) });
    },
  });
}

// Et kapitels lyd. Den signerede url udløber, så den hentes igen, når
// afspilleren beder om det (refetch), ikke af sig selv.
export function useChapterTrack(id: string, chapterId: string | null) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.books.chapterTrack(id, chapterId ?? ''),
    queryFn: () => api.books.chapterTrack(id, chapterId!),
    enabled: chapterId !== null,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

// Hvem der kan læse og lytte til bogen, for skaberen på /family.
export function useBookAccess(bookId: string | null) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.access.book(bookId ?? ''),
    queryFn: () => api.access.overview(bookId!),
    enabled: bookId !== null,
  });
}

// Alle ændringer svarer med den nye oversigt, som lægges direkte i cachen.
export function useChangeBookAccess(bookId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const onSuccess = (access: BookAccess) => queryClient.setQueryData(queryKeys.access.book(bookId), access);
  return {
    inviteByEmail: useMutation({ mutationFn: (input: InviteByEmail) => api.access.inviteByEmail(bookId, input), onSuccess }),
    createLink: useMutation({ mutationFn: () => api.access.createLink(bookId), onSuccess }),
    revoke: useMutation({ mutationFn: (inviteId: string) => api.access.revoke(bookId, inviteId), onSuccess }),
    remove: useMutation({ mutationFn: (userId: string) => api.access.remove(bookId, userId), onSuccess }),
    setHeir: useMutation({ mutationFn: (choice: ChooseHeir) => api.access.setHeir(bookId, choice), onSuccess }),
  };
}

// Invitationen bag et link. 404 og 410 prøves ikke igen.
export function useInvite(token: string) {
  const api = useApiClient();
  return useQuery({ queryKey: queryKeys.access.invite(token), queryFn: () => api.access.preview(token), retry: false });
}

export function useAcceptInvite(token: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.access.accept(token),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.books.all }),
  });
}

// Den voksne, skaberen har bedt betale (docs/DOMAIN.md, "En voksen betaler").
export function usePayerRequest(bookId: string, { enabled = true } = {}) {
  const api = useApiClient();
  return useQuery({ queryKey: queryKeys.payers.request(bookId), queryFn: () => api.payers.current(bookId), enabled });
}

export function useChangePayerRequest(bookId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const onSuccess = (data: PayerRequest) => queryClient.setQueryData(queryKeys.payers.request(bookId), data);
  return {
    ask: useMutation({ mutationFn: (input: AskPayer) => api.payers.ask(bookId, input), onSuccess }),
    withdraw: useMutation({ mutationFn: () => api.payers.withdraw(bookId), onSuccess }),
  };
}

// Bøger, der venter på, at brugeren betaler for en anden.
export function usePayableBooks() {
  const api = useApiClient();
  return useQuery({ queryKey: queryKeys.payers.books, queryFn: () => api.payers.books() });
}

// Mens Stripe har pengene, og webhooken ikke er kommet, spørges der igen.
export function usePayableBook(bookId: string, { awaitingPayment = false } = {}) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.payers.book(bookId),
    queryFn: () => api.payers.book(bookId),
    retry: false,
    refetchInterval: ({ state: { data } }) =>
      data && !data.paid && (awaitingPayment || data.paymentPending) ? 3000 : false,
  });
}

export function useOpenPayerLink() {
  const api = useApiClient();
  return useMutation({ mutationFn: (token: string) => api.payers.open(token) });
}

export function useDeclinePayableBook(bookId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.payers.decline(bookId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.payers.books, exact: true }),
  });
}

// Kunder, gavekort og loggen i admin (#86).
export function useAdminCustomers(filter: Partial<AdminCustomerFilter>) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.customerList(filter),
    queryFn: () => api.admin.customers.list(filter),
  });
}

export function useAdminCustomer(id: string) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.customer(id),
    queryFn: () => api.admin.customers.get(id),
  });
}

export function useAdminGiftCards(filter: Partial<AdminGiftCardFilter>) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.giftCards(filter),
    queryFn: () => api.admin.giftCards.list(filter),
  });
}

/** Alle betalte køb, også fra slettede konti. */
export function useAdminOrders(filter: Partial<AdminOrderFilter>) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.orders(filter),
    queryFn: () => api.admin.orders.list(filter),
  });
}

/** Grundprisen for en bog fra Stripe. Ændrer sig sjældent, så den hentes én gang. */
export function useAdminGiftPrice() {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.giftPrice,
    queryFn: () => api.admin.giftCards.price(),
    staleTime: Infinity,
  });
}

export function useAdminGiftCard(id: string) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.giftCard(id),
    queryFn: () => api.admin.giftCards.get(id),
  });
}

export function useAdminActions(filter: Partial<AdminActionFilter>) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.actions(filter),
    queryFn: () => api.admin.actions(filter),
  });
}

/** Udsted, gensend eller annullér. Alle lister og sider under kunder hentes igen. */
export function useChangeGiftCard() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.customers });
  return {
    issue: useMutation({ mutationFn: (input: IssueGift) => api.admin.giftCards.issue(input), onSuccess }),
    resend: useMutation({
      mutationFn: ({ id, input }: { id: string; input: ResendGift }) => api.admin.giftCards.resend(id, input),
      onSuccess,
    }),
    cancel: useMutation({
      mutationFn: ({ id, input }: { id: string; input: CancelGift }) => api.admin.giftCards.cancel(id, input),
      onSuccess,
    }),
  };
}

/** Tildel kredit på en kundes konto (kun superadmin). Kunderne og loggen hentes igen. */
export function useGrantCredit(customerId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: GrantCredit) => api.admin.customers.grantCredit(customerId, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.customers }),
  });
}

/** Hvad der sker med bøgerne, hvis kontoen lukkes efter et dødsfald. Hentes frisk, hver gang vinduet åbnes. */
export function useDeathPreview(customerId: string) {
  const api = useApiClient();
  return useQuery({
    queryKey: [...queryKeys.admin.customers, customerId, 'death'],
    queryFn: () => api.admin.customers.deathPreview(customerId),
    staleTime: 0,
  });
}

/** Luk en afdøds konto (kun superadmin). Kunderne og loggen hentes igen. */
export function useCloseAfterDeath(customerId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CloseAfterDeath) => api.admin.customers.closeAfterDeath(customerId, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.customers }),
  });
}

/** Slet en overdraget bog, når fortælleren beder om det (kun superadmin). Kunderne og loggen hentes igen. */
export function useDeleteForNarrator(customerId: string, bookId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: DeleteForNarrator) => api.admin.customers.deleteForNarrator(customerId, bookId, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.customers }),
  });
}

/** Sæt oplæsningen af en bog, der hænger, i gang igen. */
export function useRetryBookAudio() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (bookId: string) => api.admin.retryBookAudio(bookId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.customers }),
  });
}

/** Refusionerne i admin. Tjekkes hvert minut, så menuen viser nye anmodninger. */
export function useAdminRefunds(filter: Partial<RefundFilter>) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.refunds(filter),
    queryFn: () => api.admin.refunds.list(filter),
    refetchInterval: 60_000,
  });
}

/** Anmod, godkend eller afvis. Kunderne, loggen og omkostningerne hentes igen. */
export function useChangeRefund() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const onSuccess = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.customers }),
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.costs }),
    ]);
  };
  return {
    request: useMutation({ mutationFn: (input: RequestRefund) => api.admin.refunds.request(input), onSuccess }),
    approve: useMutation({ mutationFn: (id: string) => api.admin.refunds.approve(id), onSuccess }),
    reject: useMutation({
      mutationFn: ({ id, input }: { id: string; input: RejectRefund }) => api.admin.refunds.reject(id, input),
      onSuccess,
    }),
  };
}

/** Opslagene i et tidsrum (kalenderens uge). */
export function useAdminPosts(filter: AdminPostFilter) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.socialPosts(filter),
    queryFn: () => api.admin.social.posts(filter),
  });
}

/** Gem et opslag: nyt uden id, ellers rettes det. */
export function useSavePost() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string | null; input: SavePost }) =>
      id ? api.admin.social.updatePost(id, input) : api.admin.social.createPost(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.social }),
  });
}

/** Gem et opslag med én eller to udgaver (dansk og engelsk) på én gang. */
export function useSavePostGroup() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SavePostGroup) => api.admin.social.savePostGroup(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.social }),
  });
}

/** Den danske tekst på engelsk (DeepL). Kun for opslag uden bog. */
export function useTranslatePost() {
  const api = useApiClient();
  return useMutation({ mutationFn: (text: string) => api.admin.social.translate(text) });
}

/** Afvis et udkast. Det bliver liggende, men udgives aldrig. */
export function useRejectPost() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.admin.social.rejectPost(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.social }),
  });
}

/** Vores smag om et opslag (begge udgaver), som ugens AI-udkast lærer af. Alt tomt fjerner den. */
export function useSetPostFeedback() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: PostFeedback }) => api.admin.social.setPostFeedback(id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.social }),
  });
}

/** Det, AI'en har lært: opslag med vores smag, nyeste først. */
export function usePostFeedback() {
  const api = useApiClient();
  return useQuery({ queryKey: queryKeys.admin.socialFeedback, queryFn: () => api.admin.social.feedback() });
}

/** Slet et opslag (og den anden udgave), der ikke ligger hos Meta. */
export function useDeletePost() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.admin.social.deletePost(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.social }),
  });
}

/** Idébanken, nyeste først. */
export function useContentIdeas() {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.socialIdeas,
    queryFn: () => api.admin.social.ideas(),
  });
}

export function useChangeContentIdea() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.socialIdeas });
  return {
    create: useMutation({ mutationFn: (input: CreateContentIdea) => api.admin.social.createIdea(input), onSuccess }),
    setStatus: useMutation({
      mutationFn: ({ id, input }: { id: string; input: SetContentIdeaStatus }) => api.admin.social.setIdeaStatus(id, input),
      onSuccess,
    }),
  };
}

export function useAdminConsents() {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.socialConsents,
    queryFn: () => api.admin.social.consents(),
  });
}

export function useChangeConsent() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.social });
  return {
    create: useMutation({ mutationFn: (input: CreateConsent) => api.admin.social.createConsent(input), onSuccess }),
    revoke: useMutation({ mutationFn: (id: string) => api.admin.social.revokeConsent(id), onSuccess }),
  };
}

/** Bøger at registrere samtykke for. Søger først fra to tegn. */
export function useSocialBookSearch(q: string) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.socialBooks(q),
    queryFn: () => api.admin.social.books(q),
    enabled: q.trim().length >= 2,
  });
}

/** Tal for de udgivne opslag i perioden (Resultater). */
export function useSocialResults(filter: SocialResultsFilter) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.socialResults(filter),
    queryFn: () => api.admin.social.results(filter),
  });
}

/**
 * Kommentarer på vores opslag med Claudes svarforslag. Hentes igen hvert
 * minut, så et svar, workeren har sendt, skifter status uden genindlæsning.
 */
export function usePostComments() {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.socialComments,
    queryFn: () => api.admin.social.comments(),
    refetchInterval: 60_000,
  });
}

export function useHandleComment() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.socialComments });
  return {
    reply: useMutation({
      mutationFn: ({ id, text }: { id: string; text: string }) => api.admin.social.replyComment(id, { text }),
      onSuccess,
    }),
    dismiss: useMutation({ mutationFn: (id: string) => api.admin.social.dismissComment(id), onSuccess }),
  };
}

/** Kampagnerne, som AI-udkastene bygger på, nyeste først. */
export function useCampaigns() {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.socialCampaigns,
    queryFn: () => api.admin.social.campaigns(),
  });
}

export function useChangeCampaign() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.socialCampaigns });
  return {
    create: useMutation({ mutationFn: (input: CreateCampaign) => api.admin.social.createCampaign(input), onSuccess }),
    update: useMutation({
      mutationFn: ({ id, input }: { id: string; input: CreateCampaign }) => api.admin.social.updateCampaign(id, input),
      onSuccess,
    }),
    remove: useMutation({ mutationFn: (id: string) => api.admin.social.deleteCampaign(id), onSuccess }),
  };
}

/** Laver næste uges udkast nu. Svaret venter ikke på dem; de kommer om et par minutter. */
export function useGenerateDrafts() {
  const api = useApiClient();
  return useMutation({ mutationFn: () => api.admin.social.generateDrafts() });
}

/** Start et opslag med AI. Svaret er jobbets id; resultatet hentes med useAiDraft. */
export function useStartAiDraft() {
  const api = useApiClient();
  return useMutation({ mutationFn: (input: RequestAiDraft) => api.admin.social.startAiDraft(input) });
}

/** Status på et AI-forslag. Spørger hvert 3. sekund, til det er færdigt, fejlet eller væk. */
export function useAiDraft(jobId: string | null) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.socialAiDraft(jobId ?? ''),
    queryFn: () => api.admin.social.aiDraft(jobId!),
    enabled: !!jobId,
    retry: false,
    refetchInterval: (query) =>
      query.state.status === 'error' || (query.state.data && query.state.data.state !== 'running') ? false : 3000,
  });
}

export function useStockPhotos() {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.socialPhotos,
    queryFn: () => api.admin.social.photos(),
    // Claudes beskrivelse dukker op af sig selv, mens et foto venter på den.
    refetchInterval: (query) => (query.state.data?.items.some((p) => p.status === 'describing') ? 5000 : false),
  });
}

export function useChangeStockPhoto() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.socialPhotos });
  return {
    create: useMutation({ mutationFn: (input: CreateStockPhoto) => api.admin.social.createPhoto(input), onSuccess }),
    update: useMutation({
      mutationFn: ({ id, input }: { id: string; input: UpdateStockPhoto }) => api.admin.social.updatePhoto(id, input),
      onSuccess,
    }),
    remove: useMutation({ mutationFn: (id: string) => api.admin.social.deletePhoto(id), onSuccess }),
    // Listen skifter med det samme; svaret fra api'en henter den igen.
    reorder: useMutation({
      mutationFn: (ids: string[]) => api.admin.social.reorderPhotos({ ids }),
      onMutate: (ids) =>
        queryClient.setQueryData<AdminStockPhotoList>(queryKeys.admin.socialPhotos, (old) => old && { items: inOrder(old.items, ids) }),
      onSettled: onSuccess,
    }),
  };
}

export function useBrandAssets() {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.socialBrandAssets,
    queryFn: () => api.admin.social.brandAssets(),
  });
}

export function useChangeBrandAsset() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.socialBrandAssets });
  return {
    create: useMutation({ mutationFn: (input: CreateBrandAsset) => api.admin.social.createBrandAsset(input), onSuccess }),
    update: useMutation({
      mutationFn: ({ id, input }: { id: string; input: UpdateBrandAsset }) => api.admin.social.updateBrandAsset(id, input),
      onSuccess,
    }),
    reorder: useMutation({
      mutationFn: (ids: string[]) => api.admin.social.reorderBrandAssets({ ids }),
      onMutate: (ids) =>
        queryClient.setQueryData<AdminBrandAssetList>(queryKeys.admin.socialBrandAssets, (old) => old && { items: inOrder(old.items, ids) }),
      onSettled: onSuccess,
    }),
  };
}

// Rækkerne i ids' rækkefølge; resten (fx den anden slags brand-fil) bagefter.
function inOrder<T extends { id: string }>(items: T[], ids: string[]): T[] {
  const rank = (item: T) => {
    const i = ids.indexOf(item.id);
    return i === -1 ? ids.length : i;
  };
  return [...items].sort((a, b) => rank(a) - rank(b));
}

/** Skifter et opslags grafik mellem det redigerede foto og originalen. */
export function useSwapPhoto() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (postId: string) => api.admin.social.swapPhoto(postId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.social }),
  });
}
