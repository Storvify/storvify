import { Module } from '@nestjs/common';
import { AdminSupportController } from './admin-support.controller';
import { AdminSupportService } from './admin-support.service';
import { BrevoService } from './brevo.service';
import { InboundMailController } from './inbound-mail.controller';
import { InboundMailService } from './inbound-mail.service';
import { SupportThreadsService } from './support-threads.service';
import { SupportController } from './support.controller';
import { SupportService } from './support.service';

@Module({
  controllers: [SupportController, AdminSupportController, InboundMailController],
  providers: [SupportService, AdminSupportService, BrevoService, SupportThreadsService, InboundMailService],
})
export class SupportModule {}
