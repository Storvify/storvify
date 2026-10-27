import { createApiClient } from '@storvify/api-client';
import { ENV } from 'varlock/env';

export const api = createApiClient({
  baseUrl: ENV.API_URL,
  // TODO: Returnér Supabase access token når auth er sat op.
  getToken: () => null,
});
