import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ENV } from 'varlock/env';
import { AudioModule } from './audio/audio.module';
import { DbModule } from './db/db.module';
import { WritingModule } from './writing/writing.module';

@Module({
  imports: [
    BullModule.forRoot({
      connection: { url: ENV.REDIS_URL },
    }),
    DbModule,
    WritingModule,
    AudioModule,
  ],
})
export class WorkerModule {}
