import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { BooksModule } from '../books/books.module';
import { SampleController, StripeController } from './sample.controller';
import { SampleService } from './sample.service';

@Module({
  imports: [BooksModule, BullModule.registerQueue({ name: QUEUES.audio })],
  controllers: [SampleController, StripeController],
  providers: [SampleService],
  exports: [SampleService],
})
export class SampleModule {}
