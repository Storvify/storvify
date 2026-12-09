import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { SocialCommentsProcessor } from './social-comments.processor';

@Module({
  imports: [BullModule.registerQueue({ name: QUEUES.socialComments })],
  providers: [SocialCommentsProcessor],
})
export class SocialCommentsModule {}
