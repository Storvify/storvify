import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { BooksModule } from '../books/books.module';
import { GapsController } from './gaps.controller';
import { GapsService } from './gaps.service';

@Module({
  imports: [BooksModule, BullModule.registerQueue({ name: QUEUES.gaps })],
  controllers: [GapsController],
  providers: [GapsService],
})
export class GapsModule {}
