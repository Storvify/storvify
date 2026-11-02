import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CompleteSetupStep, CreateBook, UpdateProfile } from '@storvify/shared';
import { createContext, useContext, type ReactNode } from 'react';
import type { ApiClient } from './client';
import { queryKeys } from './query-keys';

const ApiClientContext = createContext<ApiClient | null>(null);

export function ApiClientProvider({ client, children }: { client: ApiClient; children: ReactNode }) {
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

export function useCompleteSetupStep(id: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CompleteSetupStep) => api.books.completeSetupStep(id, input),
    onSuccess: (book) => {
      queryClient.setQueryData(queryKeys.books.detail(id), book);
      return queryClient.invalidateQueries({ queryKey: queryKeys.books.all });
    },
  });
}
