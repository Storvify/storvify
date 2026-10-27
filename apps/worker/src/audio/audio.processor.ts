import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { GenerateAudioJobSchema, QUEUES } from '@storvify/shared';
import type { Job } from 'bullmq';

@Processor(QUEUES.audio)
export class AudioProcessor extends WorkerHost {
  private readonly logger = new Logger(AudioProcessor.name);

  async process(job: Job): Promise<void> {
    const data = GenerateAudioJobSchema.parse(job.data);
    // TODO: Generér lyd (TTS) for bogen og upload til Supabase Storage.
    this.logger.log(`Generating audio for book ${data.bookId}`);
  }
}
