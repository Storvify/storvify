import { Module } from '@nestjs/common';
import { BooksModule } from '../books/books.module';
import { MailModule } from '../mail/mail.module';
import { AccessController } from './access.controller';
import { AccessService } from './access.service';

@Module({
  imports: [BooksModule, MailModule],
  controllers: [AccessController],
  providers: [AccessService],
})
export class AccessModule {}
