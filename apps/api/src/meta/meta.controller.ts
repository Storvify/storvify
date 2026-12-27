import {
  Body,
  Controller,
  ForbiddenException,
  Headers,
  HttpCode,
  HttpException,
  HttpStatus,
  Inject,
  Post,
  Req,
} from '@nestjs/common';
import { cookieConsents, type Db } from '@storvify/db';
import { ConsentLogSchema, MetaEventSchema, type ConsentLog, type MetaEvent } from '@storvify/shared';
import type { Request } from 'express';
import { ENV } from 'varlock/env';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { DB } from '../db/db.module';
import { clientIp } from '../gifts/gifts-public.controller';
import { sendMetaEvent } from './conversions';

const LANDING = [ENV.WEB_URL_DA, ENV.WEB_URL_EN].map((url) => new URL(url).origin);

// Højst så mange rækker i samtykkeloggen pr. IP i timen, så den ikke kan fyldes
// udefra. IP'en ligger kun i hukommelsen; api'en kører som én proces.
const MAX_CONSENTS = 20;
const CONSENT_WINDOW_MS = 60 * 60 * 1000;

// Hændelser fra landingen til Conversions API. Landingen sender kun, når den
// besøgende har sagt ja til markedsføringscookies (components/meta-pixel.tsx).
@Controller('meta')
export class MetaController {
  private readonly consentCalls = new Map<string, { count: number; until: number }>();

  constructor(@Inject(DB) private readonly db: Db) {}

  // Samtykkeloggen (cookie_consents). Domænet tages fra origin, ikke fra kaldet.
  @Post('consents')
  @HttpCode(204)
  async consent(
    @Req() req: Request,
    @Headers('origin') origin: string | undefined,
    @Body(new ZodValidationPipe(ConsentLogSchema)) log: ConsentLog,
  ): Promise<void> {
    if (!origin || !LANDING.includes(origin)) throw new ForbiddenException();
    const ip = clientIp(req);
    const now = Date.now();
    const calls = this.consentCalls.get(ip);
    if (!calls || calls.until < now) this.consentCalls.set(ip, { count: 1, until: now + CONSENT_WINDOW_MS });
    else if (++calls.count > MAX_CONSENTS) throw new HttpException('Too many requests', HttpStatus.TOO_MANY_REQUESTS);
    await this.db.insert(cookieConsents).values({ ...log, domain: new URL(origin).hostname });
  }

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
