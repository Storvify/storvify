import {
  Body,
  Controller,
  HttpCode,
  Injectable,
  Post,
  UnauthorizedException,
  UseGuards,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { InboundMailSchema, type InboundMail } from '@storvify/shared';
import type { Request } from 'express';
import { ENV } from 'varlock/env';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { InboundMailService } from './inbound-mail.service';
import { hasInboundSecret } from './inbound-secret';

/** Kun Cloudflare-Workeren kender INBOUND_MAIL_SECRET. */
@Injectable()
export class InboundMailGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    if (!hasInboundSecret(req.headers.authorization, ENV.INBOUND_MAIL_SECRET)) throw new UnauthorizedException();
    return true;
  }
}

/**
 * Indgående mail fra Cloudflare Email Routing via Workeren i apps/inbound-mail.
 * Ikke bag AuthGuard: kaldet kommer fra Cloudflare, ikke fra en bruger.
 * 2xx = håndteret (også dubletter); 5xx = Workeren prøver igen senere.
 */
@Controller('inbound-mail')
@UseGuards(InboundMailGuard)
export class InboundMailController {
  constructor(private readonly inbound: InboundMailService) {}

  @Post()
  @HttpCode(204)
  async receive(@Body(new ZodValidationPipe(InboundMailSchema)) mail: InboundMail): Promise<void> {
    await this.inbound.receive(mail);
  }
}
