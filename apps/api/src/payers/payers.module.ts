import { Module } from '@nestjs/common';
import { BooksModule } from '../books/books.module';
import { MailModule } from '../mail/mail.module';
import { SampleModule } from '../sample/sample.module';
import { StripeModule } from '../stripe/stripe.module';
import { PayersController } from './payers.controller';
import { PayersService } from './payers.service';

@Module({
  imports: [BooksModule, MailModule, SampleModule, StripeModule],
  controllers: [PayersController],
  providers: [PayersService],
})
export class PayersModule {}
