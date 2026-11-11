import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ENV } from 'varlock/env';
import { AudioModule } from './audio/audio.module';
import { DbModule } from './db/db.module';
import { FactsModule } from './facts/facts.module';
import { OutlineModule } from './outline/outline.module';
import { GiftsModule } from './gifts/gifts.module';
import { RequestsModule } from './requests/requests.module';
import { RetentionModule } from './retention/retention.module';
import { TranscriptionModule } from './transcription/transcription.module';
import { WritingModule } from './writing/writing.module';

@Module({
  imports: [
    BullModule.forRoot({
      connection: { url: ENV.REDIS_URL },
    }),
    DbModule,
    WritingModule,
    AudioModule,
    GiftsModule,
    RetentionModule,
    TranscriptionModule,
    FactsModule,
    OutlineModule,
    RequestsModule,
  ],
})
export class WorkerModule {}
