import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { BooksController } from './books.controller';
import { BooksService } from './books.service';

@Module({
  imports: [BullModule.registerQueue({ name: QUEUES.writing }, { name: QUEUES.audio })],
  controllers: [BooksController],
  providers: [BooksService],
  exports: [BooksService],
})
export class BooksModule {}
