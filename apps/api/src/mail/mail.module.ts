import { Module } from '@nestjs/common';
import { BrevoService } from './brevo.service';

/** Api'ens mails via Brevo. Én instans, som access og support deler. */
@Module({
  providers: [BrevoService],
  exports: [BrevoService],
})
export class MailModule {}
