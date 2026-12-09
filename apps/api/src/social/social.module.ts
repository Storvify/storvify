import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { SocialController } from './social.controller';
import { SocialService } from './social.service';
import { TranslationModule } from '../translation/translation.module';
import { CommentsService } from './comments.service';
import { PostVisitsService } from './post-visits.service';
import { SocialStorage } from './social-storage';
import { AiDraftsService } from './ai-drafts.service';
import { PhotosService } from './photos.service';
import { BrandAssetsService } from './brand-assets.service';

@Module({
  imports: [TranslationModule, BullModule.registerQueue({ name: QUEUES.socialDrafts }, { name: QUEUES.social }, { name: QUEUES.socialComments })],
  controllers: [SocialController],
  providers: [SocialService, SocialStorage, PostVisitsService, CommentsService, PhotosService, BrandAssetsService, AiDraftsService],
})
export class SocialModule {}
