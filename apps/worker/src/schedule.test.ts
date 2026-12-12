import { afterEach, describe, expect, it, vi } from 'vitest';
import { scheduleInProduction } from './schedule';

const fakeQueue = () => ({ upsertJobScheduler: vi.fn(), removeJobScheduler: vi.fn() });

describe('faste jobs', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('kører kun i produktion og fjernes fra en dev-workers Redis', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    const dev = fakeQueue();
    await scheduleInProduction(dev as never, 'publish-due-posts', { every: 1000 });
    expect(dev.upsertJobScheduler).not.toHaveBeenCalled();
    expect(dev.removeJobScheduler).toHaveBeenCalledWith('publish-due-posts');

    vi.stubEnv('NODE_ENV', 'production');
    const prod = fakeQueue();
    await scheduleInProduction(prod as never, 'publish-due-posts', { every: 1000 });
    expect(prod.upsertJobScheduler).toHaveBeenCalledWith('publish-due-posts', { every: 1000 });
  });
});
