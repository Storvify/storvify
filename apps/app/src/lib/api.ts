import { createApiClient } from '@storvify/api-client';

export const api = createApiClient({
  baseUrl: import.meta.env.VITE_API_URL ?? 'http://localhost:4000',
  // TODO: Returnér Supabase access token når auth er sat op.
  getToken: () => null,
});
