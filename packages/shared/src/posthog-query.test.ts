import { afterEach, expect, it, vi } from 'vitest';
import { deletePostHogPerson } from './posthog-query';

afterEach(() => vi.unstubAllGlobals());

const api = { host: 'https://eu.i.posthog.com', key: 'phx_test' };
const answer = (deletion_errors: object[]) =>
  vi.stubGlobal('fetch', async () => Response.json({ persons_found: 1, deletion_errors }, { status: 202 }));

it('en sletning, PostHog melder som fejlet i et 202-svar, er en fejl', async () => {
  answer([{ person_uuid: 'p1', step: 'delete_person' }]);
  await expect(deletePostHogPerson(api, 'u1')).rejects.toThrow('delete_person');

  answer([]);
  await expect(deletePostHogPerson(api, 'u1')).resolves.toBeUndefined();
});
