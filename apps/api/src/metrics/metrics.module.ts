import { Module } from '@nestjs/common';
import { BooksModule } from '../books/books.module';
import { MetricsController } from './metrics.controller';
import { MetricsService } from './metrics.service';

@Module({
  imports: [BooksModule],
  controllers: [MetricsController],
  providers: [MetricsService],
})
export class MetricsModule {}
