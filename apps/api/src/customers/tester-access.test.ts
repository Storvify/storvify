import { afterEach, describe, expect, it, vi } from 'vitest';
import { TesterAccessService } from './tester-access.service';

vi.mock('varlock/env', () => ({
  ENV: { CF_ACCOUNT_ID: 'acc', CF_TESTERS_LIST_ID: 'list', CF_API_TOKEN: 'token' },
}));

afterEach(() => vi.unstubAllGlobals());

describe('testlisten i Cloudflare', () => {
  // Gavekortet skal gælde, selvom Cloudflare er nede eller tokenet er forkert.
  it('en fejl hos Cloudflare stopper ikke udstedelsen', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('nope', { status: 403 }));
    vi.stubGlobal('fetch', fetch);

    await expect(new TesterAccessService().allow('mor@example.com')).resolves.toBeUndefined();
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe('https://api.cloudflare.com/client/v4/accounts/acc/gateway/lists/list');
    expect(JSON.parse(init.body).append[0].value).toBe('mor@example.com');
  });
});
