import { Body, Controller, ForbiddenException, Headers, HttpCode, Post, Req } from '@nestjs/common';
import { MetaEventSchema, type MetaEvent } from '@storvify/shared';
import type { Request } from 'express';
import { ENV } from 'varlock/env';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { clientIp } from '../gifts/gifts-public.controller';
import { sendMetaEvent } from './conversions';

const LANDING = [ENV.WEB_URL_DA, ENV.WEB_URL_EN].map((url) => new URL(url).origin);

// Hændelser fra landingen til Conversions API. Landingen sender kun, når den
// besøgende har sagt ja til markedsføringscookies (components/meta-pixel.tsx).
@Controller('meta')
export class MetaController {
  @Post('events')
  @HttpCode(204)
  async event(
    @Req() req: Request,
    @Headers('origin') origin: string | undefined,
    @Headers('user-agent') userAgent: string | undefined,
    @Body(new ZodValidationPipe(MetaEventSchema)) event: MetaEvent,
  ): Promise<void> {
    if (!origin || !LANDING.includes(origin)) throw new ForbiddenException();
    // Svaret venter ikke på Meta; en fejl logges i sendMetaEvent.
    void sendMetaEvent(event, clientIp(req), userAgent ?? '');
  }
}
