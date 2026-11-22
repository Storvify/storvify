import { Module } from '@nestjs/common';
import { AdminSupportController } from './admin-support.controller';
import { AdminSupportService } from './admin-support.service';
import { BrevoService } from './brevo.service';
import { CasesController } from './cases.controller';
import { CasesService } from './cases.service';
import { InboundMailController } from './inbound-mail.controller';
import { InboundMailService } from './inbound-mail.service';
import { SupportStorage } from './support-storage';
import { SupportThreadsService } from './support-threads.service';
import { SupportController } from './support.controller';
import { SupportService } from './support.service';

@Module({
  controllers: [SupportController, CasesController, AdminSupportController, InboundMailController],
  providers: [SupportService, AdminSupportService, BrevoService, SupportThreadsService, InboundMailService, CasesService, SupportStorage],
  // Kundens side i admin viser kundens tråde.
  exports: [SupportThreadsService],
})
export class SupportModule {}
