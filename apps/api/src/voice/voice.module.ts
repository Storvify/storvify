import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { BookAudioModule } from '../book-audio/book-audio.module';
import { BooksModule } from '../books/books.module';
import { SampleModule } from '../sample/sample.module';
import { VoiceController } from './voice.controller';
import { VoiceService } from './voice.service';

@Module({
  imports: [BooksModule, BookAudioModule, SampleModule, BullModule.registerQueue({ name: QUEUES.voiceSample })],
  controllers: [VoiceController],
  providers: [VoiceService],
})
export class VoiceModule {}
