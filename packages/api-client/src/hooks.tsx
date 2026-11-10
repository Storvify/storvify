import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AdminContactFilter,
  AdminFeedbackFilter,
  UpdateAdminContactRequest,
  CreateBook,
  CreateContactRequest,
  CreateFeedback,
  CreateQuestion,
  Locale,
  SaveAudioAnswer,
  SaveSetupStep,
  SaveTextAnswer,
  UpdateDisplay,
  UpdateFact,
  UpdateLocale,
  UpdateProfile,
  UpdateQuestion,
  UpdateTranslation,
} from '@storvify/shared';
import { createContext, useContext, type ReactNode } from 'react';
import type { ApiClient } from './client';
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

export function useHealth() {
  const api = useApiClient();
  return useQuery({ queryKey: queryKeys.health, queryFn: () => api.health() });
}

export function useSendFeedback() {
  const api = useApiClient();
  return useMutation({ mutationFn: (input: CreateFeedback) => api.support.feedback(input) });
}

export function useSendContactRequest() {
  const api = useApiClient();
  return useMutation({ mutationFn: (input: CreateContactRequest) => api.support.contact(input) });
}

export function useProfile(userId: string) {
  const api = useApiClient();
  return useQuery({ queryKey: queryKeys.me(userId), queryFn: () => api.me.get() });
}

export function useUpdateProfile(userId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateProfile) => api.me.update(input),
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
    onSuccess: (profile) => queryClient.setQueryData(queryKeys.me(userId), profile),
  });
}

export function useBooks() {
  const api = useApiClient();
  return useQuery({ queryKey: queryKeys.books.all, queryFn: () => api.books.list() });
}

export function useBook(id: string) {
  const api = useApiClient();
  return useQuery({ queryKey: queryKeys.books.detail(id), queryFn: () => api.books.get(id) });
}

export function useCreateBook() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateBook) => api.books.create(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.books.all }),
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

export function useApproveFacts(id: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.books.approveFacts(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.books.detail(id) }),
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

export function useAdminContactRequests(filter: Partial<AdminContactFilter>) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.contactRequests(filter),
    queryFn: () => api.admin.support.contactRequests(filter),
  });
}

export function useAdminContactRequest(id: string) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.contactRequest(id),
    queryFn: () => api.admin.support.contactRequest(id),
  });
}

// Læst og besvaret ændrer lister og badge, så alt under support hentes igen.
export function useMarkFeedbackRead() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.admin.support.markFeedbackRead(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.support }),
  });
}

export function useUpdateContactRequest() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateAdminContactRequest }) =>
      api.admin.support.updateContactRequest(id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.support }),
  });
}
