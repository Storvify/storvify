import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { SocialDraftsProcessor } from './social-drafts.processor';

@Module({
  imports: [BullModule.registerQueue({ name: QUEUES.socialDrafts })],
  providers: [SocialDraftsProcessor],
})
export class SocialDraftsModule {}
