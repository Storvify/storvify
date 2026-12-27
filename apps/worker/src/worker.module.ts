import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ENV } from 'varlock/env';
import { AudioModule } from './audio/audio.module';
import { DbModule } from './db/db.module';
import { FactsModule } from './facts/facts.module';
import { FollowUpsModule } from './follow-ups/follow-ups.module';
import { GapsModule } from './gaps/gaps.module';
import { OrdersModule } from './orders/orders.module';
import { OutlineModule } from './outline/outline.module';
import { GiftsModule } from './gifts/gifts.module';
import { ReportsModule } from './reports/reports.module';
import { RequestsModule } from './requests/requests.module';
import { RetentionModule } from './retention/retention.module';
import { SocialModule } from './social/social.module';
import { SocialDraftsModule } from './social-drafts/social-drafts.module';
import { SocialMetricsModule } from './social-metrics/social-metrics.module';
import { SocialCommentsModule } from './social-comments/social-comments.module';
import { StoreReportsModule } from './store-reports/store-reports.module';
import { TranscriptionModule } from './transcription/transcription.module';
import { VoiceSampleModule } from './voice-sample/voice-sample.module';
import { WritingModule } from './writing/writing.module';

@Module({
  imports: [
    BullModule.forRoot({
      connection: { url: ENV.REDIS_URL },
    }),
    DbModule,
    WritingModule,
    AudioModule,
    GiftsModule,
    RetentionModule,
    TranscriptionModule,
    FactsModule,
    GapsModule,
    FollowUpsModule,
    OutlineModule,
    OrdersModule,
    RequestsModule,
    VoiceSampleModule,
    ReportsModule,
    SocialModule,
    SocialDraftsModule,
    SocialMetricsModule,
    SocialCommentsModule,
    StoreReportsModule,
  ],
})
export class WorkerModule {}
