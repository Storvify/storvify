import { NotFoundException } from '@nestjs/common';
import { GENERATE_SINGLE_DRAFT } from '@storvify/shared';
import type { Queue } from 'bullmq';
import { describe, expect, it, vi } from 'vitest';
import { AiDraftsService } from './ai-drafts.service';

const DRAFT = {
  variants: [
    { profile: 'da', caption: 'Hej', mediaUrl: 'https://cdn/a.jpg', mediaType: 'image', carouselUrls: null, uneditedMediaUrl: null },
  ],
  photoId: null,
  bookId: null,
  campaignId: null,
  ideaId: null,
  editsRejected: 0,
  editsFailed: 0,
};

describe('AI-forslag i editoren', () => {
  it('lægges i køen, og status svarer done med udkastet eller failed med grunden', async () => {
    const jobs = new Map<string, { name: string; state: string; returnvalue?: unknown; failedReason?: string }>();
    const queue = {
      add: vi.fn(async (name: string) => {
        jobs.set('1', { name, state: 'active' });
        return { id: '1' };
      }),
      getJob: vi.fn(async (id: string) => {
        const job = jobs.get(id);
        return job && { ...job, getState: async () => job.state };
      }),
    };
    const service = new AiDraftsService(queue as unknown as Queue);

    const { jobId } = await service.start({ idea: 'Julegaven', ideaId: null, format: 'auto' });
    expect(queue.add).toHaveBeenCalledWith(
      GENERATE_SINGLE_DRAFT,
      { idea: 'Julegaven', ideaId: null, format: 'auto' },
      expect.objectContaining({ attempts: 1 }),
    );
    expect(await service.status(jobId)).toEqual({ state: 'running' });

    Object.assign(jobs.get('1')!, { state: 'completed', returnvalue: DRAFT });
    expect(await service.status(jobId)).toEqual({ state: 'done', draft: DRAFT });

    Object.assign(jobs.get('1')!, { state: 'failed', failedReason: 'Intet bud bestod tjekket: lød som reklame' });
    expect(await service.status(jobId)).toEqual({ state: 'failed', reason: 'Intet bud bestod tjekket: lød som reklame' });

    await expect(service.status('ukendt')).rejects.toBeInstanceOf(NotFoundException);
  });
});
