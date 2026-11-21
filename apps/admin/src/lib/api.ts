import { createApiClient } from '@storvify/api-client';
import { onPageHost } from '@storvify/shared';
import { ENV } from 'varlock/env';
import { supabase } from './supabase';

/** Så længe et kald må tage, før det afbrydes med en TimeoutError. */
const REQUEST_TIMEOUT_MS = 20_000;

export const api = createApiClient({
  baseUrl: onPageHost(ENV.API_URL),
  getToken: async () => (await supabase.auth.getSession()).data.session?.access_token,
  // Svarer api'en aldrig (fx når databasens pool er blokeret), ville siden
  // ellers vise skeleton for evigt. Efter timeout viser siden en fejl i stedet.
  fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) }),
});

/** Om fejlen er et kald, der blev afbrudt efter REQUEST_TIMEOUT_MS. */
export const isTimeout = (error: Error) => error.name === 'TimeoutError';
