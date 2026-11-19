import { Module } from '@nestjs/common';
import { BooksModule } from '../books/books.module';
import { BrevoService } from '../support/brevo.service';
import { AccessController } from './access.controller';
import { AccessService } from './access.service';

@Module({
  imports: [BooksModule],
  controllers: [AccessController],
  providers: [AccessService, BrevoService],
})
export class AccessModule {}
