import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { BooksModule } from '../books/books.module';
import { AccountService } from './account.service';
import { HandoverService } from './handover.service';
import { ProfilesController } from './profiles.controller';
import { ProfilesService } from './profiles.service';

@Module({
  imports: [BooksModule, BullModule.registerQueue({ name: QUEUES.retention })],
  controllers: [ProfilesController],
  providers: [ProfilesService, AccountService, HandoverService],
  exports: [AccountService],
})
export class ProfilesModule {}
