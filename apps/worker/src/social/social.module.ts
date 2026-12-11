import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { SocialProcessor } from './social.processor';

@Module({
  imports: [BullModule.registerQueue({ name: QUEUES.social })],
  providers: [SocialProcessor],
})
export class SocialModule {}
