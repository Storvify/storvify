import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { BookAudioModule } from '../book-audio/book-audio.module';
import { BooksModule } from '../books/books.module';
import { SampleController, StripeController } from './sample.controller';
import { SampleService } from './sample.service';

@Module({
  imports: [BooksModule, BookAudioModule, BullModule.registerQueue({ name: QUEUES.audio }, { name: QUEUES.gifts }, { name: QUEUES.orders })],
  controllers: [SampleController, StripeController],
  providers: [SampleService],
  exports: [SampleService],
})
export class SampleModule {}
