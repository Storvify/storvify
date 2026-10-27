import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { QUEUES, WriteChapterJobSchema } from '@storvify/shared';
import type { Job } from 'bullmq';

@Processor(QUEUES.writing)
export class WritingProcessor extends WorkerHost {
  private readonly logger = new Logger(WritingProcessor.name);

  async process(job: Job): Promise<void> {
    const data = WriteChapterJobSchema.parse(job.data);
    // TODO: Hent interview fra Supabase, kald Claude med prompt fra @storvify/prompts, gem kapitel.
    this.logger.log(`Writing chapter ${data.chapterKey} for book ${data.bookId}`);
  }
}
