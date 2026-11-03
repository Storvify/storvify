import { createApiClient } from '@storvify/api-client';
import { ENV } from 'varlock/env';
import { supabase } from './supabase';

export const api = createApiClient({
  baseUrl: ENV.API_URL,
  getToken: async () => (await supabase.auth.getSession()).data.session?.access_token,
});
