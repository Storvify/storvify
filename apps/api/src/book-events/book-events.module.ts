import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { BooksModule } from '../books/books.module';
import { BookChangedInterceptor } from './book-changed.interceptor';
import { BookEventsController } from './book-events.controller';
import { BookEventsService } from './book-events.service';

@Module({
  imports: [BooksModule],
  controllers: [BookEventsController],
  providers: [BookEventsService, { provide: APP_INTERCEPTOR, useClass: BookChangedInterceptor }],
})
export class BookEventsModule {}
