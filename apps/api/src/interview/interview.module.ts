import { Module } from '@nestjs/common';
import { BooksModule } from '../books/books.module';
import { InterviewController } from './interview.controller';
import { InterviewService } from './interview.service';

@Module({
  imports: [BooksModule],
  controllers: [InterviewController],
  providers: [InterviewService],
})
export class InterviewModule {}
