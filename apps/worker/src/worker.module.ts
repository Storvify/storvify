import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ENV } from 'varlock/env';
import { AudioModule } from './audio/audio.module';
import { WritingModule } from './writing/writing.module';

@Module({
  imports: [
    BullModule.forRoot({
      connection: { url: ENV.REDIS_URL },
    }),
    WritingModule,
    AudioModule,
  ],
})
export class WorkerModule {}
