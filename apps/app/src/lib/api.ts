import { createApiClient } from '@storvify/api-client';
import { ENV } from 'varlock/env';
import { supabase } from './supabase';

// I dev går api-kaldene gennem Vites proxy på samme adresse (vite.config.ts).
export const api = createApiClient({
  baseUrl: import.meta.env.DEV ? '/api' : ENV.API_URL,
  getToken: async () => (await supabase.auth.getSession()).data.session?.access_token,
});
