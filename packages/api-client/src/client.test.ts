import { describe, expect, it } from 'vitest';
import { ApiError, createApiClient, refused } from './client';

describe('api-klientens stier', () => {
  it('lader et id fra URL’en blive i sit eget segment, så det ikke kan pege på en anden route', async () => {
    const urls: string[] = [];
    const client = createApiClient({
      baseUrl: 'https://api.test',
      fetch: async (input) => {
        urls.push(String(input));
        return new Response(null, { status: 404 });
      },
    });
    await client.books.facts('../../admin/customers?x=').catch(() => {});
    expect(new URL(urls[0]!).pathname).toBe('/books/..%2F..%2Fadmin%2Fcustomers%3Fx%3D/facts');
  });
});

describe('fejl, der ikke prøves igen', () => {
  it('et nej fra api’en (4xx) prøves ikke igen, men en fejl på serveren, timeout og for mange kald gør', () => {
    expect([401, 403, 404, 409].map((status) => refused(new ApiError(status, null)))).toEqual([true, true, true, true]);
    expect([408, 429, 500, 503].map((status) => refused(new ApiError(status, null)))).toEqual([false, false, false, false]);
    expect(refused(new TypeError('Failed to fetch'))).toBe(false);
  });
});
