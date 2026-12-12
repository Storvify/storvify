import { describe, expect, it } from 'vitest';
import { createApiClient } from './client';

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
