import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { SocialController } from './social.controller';
import { SocialService } from './social.service';
import { TranslationModule } from '../translation/translation.module';
import { SocialStorage } from './social-storage';

@Module({
  imports: [TranslationModule, BullModule.registerQueue({ name: QUEUES.socialDrafts })],
  controllers: [SocialController],
  providers: [SocialService, SocialStorage],
})
export class SocialModule {}
