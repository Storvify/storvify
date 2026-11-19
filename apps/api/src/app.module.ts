import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ENV } from 'varlock/env';
import { AccessModule } from './access/access.module';
import { AssetsModule } from './assets/assets.module';
import { BookAudioModule } from './book-audio/book-audio.module';
import { BooksModule } from './books/books.module';
import { ChaptersModule } from './chapters/chapters.module';
import { DbModule } from './db/db.module';
import { HealthModule } from './health/health.module';
import { FactsModule } from './facts/facts.module';
import { GapsModule } from './gaps/gaps.module';
import { GiftsModule } from './gifts/gifts.module';
import { InterviewModule } from './interview/interview.module';
import { OrdersModule } from './orders/orders.module';
import { OutlineModule } from './outline/outline.module';
import { ProfilesModule } from './profiles/profiles.module';
import { QuestionsModule } from './questions/questions.module';
import { SampleModule } from './sample/sample.module';
import { SessionsModule } from './sessions/sessions.module';
import { SupportModule } from './support/support.module';
import { VoiceModule } from './voice/voice.module';

@Module({
  imports: [
    BullModule.forRoot({
      connection: { url: ENV.REDIS_URL },
    }),
    AccessModule,
    AssetsModule,
    DbModule,
    HealthModule,
    BooksModule,
    BookAudioModule,
    ChaptersModule,
    GiftsModule,
    InterviewModule,
    FactsModule,
    GapsModule,
    OrdersModule,
    OutlineModule,
    ProfilesModule,
    QuestionsModule,
    SampleModule,
    SessionsModule,
    SupportModule,
    VoiceModule,
  ],
})
export class AppModule {}
