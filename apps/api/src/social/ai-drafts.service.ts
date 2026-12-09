import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, NotFoundException } from '@nestjs/common';
import {
  AiDraftSchema,
  GENERATE_SINGLE_DRAFT,
  QUEUES,
  type AiDraftJob,
  type AiDraftStatus,
  type RequestAiDraft,
} from '@storvify/shared';
import type { Queue } from 'bullmq';

// Jobbet og dets resultat beholdes en time, så editoren kan nå at hente det.
const KEEP = { age: 3600 };

/**
 * Et opslag lavet med AI fra editoren. Workeren laver det
 * (social-drafts.processor.ts) og returnerer det uden at gemme; det bliver
 * først et opslag, når vi gemmer i editoren. Api'en laver ingen AI-kald.
 */
@Injectable()
export class AiDraftsService {
  constructor(@InjectQueue(QUEUES.socialDrafts) private readonly queue: Queue) {}

  // Ét forsøg: et nyt forsøg koster igen, og vi kan selv trykke igen.
  async start(input: RequestAiDraft): Promise<AiDraftJob> {
    const job = await this.queue.add(GENERATE_SINGLE_DRAFT, input, {
      attempts: 1,
      removeOnComplete: KEEP,
      removeOnFail: KEEP,
    });
    return { jobId: job.id! };
  }

  async status(jobId: string): Promise<AiDraftStatus> {
    const job = await this.queue.getJob(jobId);
    if (!job || job.name !== GENERATE_SINGLE_DRAFT) throw new NotFoundException();
    const state = await job.getState();
    if (state === 'completed') {
      const draft = AiDraftSchema.safeParse(job.returnvalue);
      return draft.success
        ? { state: 'done', draft: draft.data }
        : { state: 'failed', reason: 'Forslaget kunne ikke læses' };
    }
    if (state === 'failed') return { state: 'failed', reason: job.failedReason || 'Ukendt fejl' };
    return { state: 'running' };
  }
}
