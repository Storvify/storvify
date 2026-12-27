import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { AudioProcessor } from './audio.processor';
import { BookVoicing } from './book-voicing';

@Module({
  imports: [BullModule.registerQueue({ name: QUEUES.audio }, { name: QUEUES.chapterRequests })],
  providers: [AudioProcessor, BookVoicing],
})
export class AudioModule {}
