import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ENV } from 'varlock/env';
import { BooksModule } from './books/books.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    BullModule.forRoot({
      connection: { url: ENV.REDIS_URL },
    }),
    HealthModule,
    BooksModule,
  ],
})
export class AppModule {}
