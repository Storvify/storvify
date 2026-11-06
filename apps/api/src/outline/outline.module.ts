import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { BooksModule } from '../books/books.module';
import { OutlineController } from './outline.controller';
import { OutlineService } from './outline.service';

@Module({
  imports: [BooksModule, BullModule.registerQueue({ name: QUEUES.outline })],
  controllers: [OutlineController],
  providers: [OutlineService],
  exports: [OutlineService],
})
export class OutlineModule {}
