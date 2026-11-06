import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { BooksModule } from '../books/books.module';
import { OutlineModule } from '../outline/outline.module';
import { FactsController } from './facts.controller';
import { FactsService } from './facts.service';

@Module({
  imports: [BooksModule, OutlineModule, BullModule.registerQueue({ name: QUEUES.facts })],
  controllers: [FactsController],
  providers: [FactsService],
})
export class FactsModule {}
