import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { SentryGlobalFilter, SentryModule } from '@sentry/nestjs/setup';
import { ENV } from 'varlock/env';
import { AccessModule } from './access/access.module';
import { PayersModule } from './payers/payers.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { AssetsModule } from './assets/assets.module';
import { BookAudioModule } from './book-audio/book-audio.module';
import { BookEventsModule } from './book-events/book-events.module';
import { BooksModule } from './books/books.module';
import { ChaptersModule } from './chapters/chapters.module';
import { CustomersModule } from './customers/customers.module';
import { DbModule } from './db/db.module';
import { HealthModule } from './health/health.module';
import { FactsModule } from './facts/facts.module';
import { GapsModule } from './gaps/gaps.module';
import { GiftsModule } from './gifts/gifts.module';
import { InterviewModule } from './interview/interview.module';
import { MetaModule } from './meta/meta.module';
import { CostsModule } from './costs/costs.module';
import { RefundsModule } from './refunds/refunds.module';
import { MetricsModule } from './metrics/metrics.module';
import { OrdersModule } from './orders/orders.module';
import { OutlineModule } from './outline/outline.module';
import { ProfilesModule } from './profiles/profiles.module';
import { QuestionsModule } from './questions/questions.module';
import { SampleModule } from './sample/sample.module';
import { SessionsModule } from './sessions/sessions.module';
import { SocialModule } from './social/social.module';
import { SupportModule } from './support/support.module';
import { VoiceModule } from './voice/voice.module';

@Module({
  imports: [
    SentryModule.forRoot(),
    BullModule.forRoot({
      connection: { url: ENV.REDIS_URL },
    }),
    AccessModule,
    PayersModule,
    AnalyticsModule,
    AssetsModule,
    CustomersModule,
    DbModule,
    HealthModule,
    BooksModule,
    BookAudioModule,
    BookEventsModule,
    ChaptersModule,
    GiftsModule,
    InterviewModule,
    MetaModule,
    MetricsModule,
    CostsModule,
    RefundsModule,
    FactsModule,
    GapsModule,
    OrdersModule,
    OutlineModule,
    ProfilesModule,
    QuestionsModule,
    SampleModule,
    SessionsModule,
    SocialModule,
    SupportModule,
    VoiceModule,
  ],
  // Fejl, der ikke er en HttpException, sendes til Sentry (docs/DEPLOYMENT.md, "Sentry").
  providers: [{ provide: APP_FILTER, useClass: SentryGlobalFilter }],
})
export class AppModule {}
