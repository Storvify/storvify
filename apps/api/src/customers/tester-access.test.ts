import { afterEach, describe, expect, it, vi } from 'vitest';
import { TesterAccessService } from './tester-access.service';

vi.mock('varlock/env', () => ({
  ENV: { CF_ACCOUNT_ID: 'acc', CF_TESTERS_POLICY_ID: 'policy', CF_API_TOKEN: 'token' },
}));

afterEach(() => vi.unstubAllGlobals());

const URL = 'https://api.cloudflare.com/client/v4/accounts/acc/access/policies/policy';
const policy = (...emails: string[]) =>
  new Response(JSON.stringify({ result: { name: 'Testpersoner', decision: 'allow', include: emails.map((email) => ({ email: { email } })) } }));

describe('testpersoner i Cloudflare', () => {
  it('sætter mailen i politikken og tager den ud igen, uden at røre de andre', async () => {
    const fetch = vi.fn().mockImplementation((_url: string, init?: RequestInit) =>
      Promise.resolve(init?.method === 'PUT' ? new Response('{}') : policy('pladsholder@example.com', 'mor@example.com')),
    );
    vi.stubGlobal('fetch', fetch);
    const access = new TesterAccessService();

    await access.allow('far@example.com');
    const added = JSON.parse(fetch.mock.calls[1]![1].body);
    expect(fetch.mock.calls[1]![0]).toBe(URL);
    expect(added.include.map((r: { email: { email: string } }) => r.email.email)).toEqual([
      'pladsholder@example.com',
      'mor@example.com',
      'far@example.com',
    ]);

    await access.revoke('mor@example.com');
    const removed = JSON.parse(fetch.mock.calls[3]![1].body);
    expect(removed.include.map((r: { email: { email: string } }) => r.email.email)).toEqual(['pladsholder@example.com']);
  });

  // Gavekortet skal gælde, selvom Cloudflare er nede eller tokenet er forkert.
  it('en fejl hos Cloudflare stopper ikke udstedelsen', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('nope', { status: 403 })));
    await expect(new TesterAccessService().allow('mor@example.com')).resolves.toBeUndefined();
  });
});
