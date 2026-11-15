import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { BooksModule } from '../books/books.module';
import { VoiceController } from './voice.controller';
import { VoiceService } from './voice.service';

@Module({
  imports: [BooksModule, BullModule.registerQueue({ name: QUEUES.voiceSample })],
  controllers: [VoiceController],
  providers: [VoiceService],
})
export class VoiceModule {}
