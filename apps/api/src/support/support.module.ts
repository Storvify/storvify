import { Module } from '@nestjs/common';
import { MailModule } from '../mail/mail.module';
import { AdminSupportController } from './admin-support.controller';
import { AdminSupportService } from './admin-support.service';
import { CasesController } from './cases.controller';
import { CasesService } from './cases.service';
import { InboundMailController } from './inbound-mail.controller';
import { InboundMailService } from './inbound-mail.service';
import { PublicContactController } from './public-contact.controller';
import { SupportStorage } from './support-storage';
import { SupportThreadsService } from './support-threads.service';
import { SupportController } from './support.controller';
import { SupportService } from './support.service';

@Module({
  imports: [MailModule],
  controllers: [
    SupportController,
    PublicContactController,
    CasesController,
    AdminSupportController,
    InboundMailController,
  ],
  providers: [SupportService, AdminSupportService, SupportThreadsService, InboundMailService, CasesService, SupportStorage],
  // Kundens side i admin viser kundens tråde.
  exports: [SupportThreadsService],
})
export class SupportModule {}
