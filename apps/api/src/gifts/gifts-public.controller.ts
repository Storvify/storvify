import { Controller, Get, Param, Req } from '@nestjs/common';
import { GiftCodeSchema, type GiftCode, type PublicGift } from '@storvify/shared';
import type { Request } from 'express';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { GiftsService } from './gifts.service';

/**
 * Klientens IP til rate-limit. Traefik lægger den adresse, den ser, sidst i
 * x-forwarded-for; de første værdier kan klienten selv skrive.
 */
function clientIp(req: Request): string {
  const header = req.headers['x-forwarded-for'];
  const last = (Array.isArray(header) ? header.join(',') : header)?.split(',').at(-1)?.trim();
  return last || req.socket.remoteAddress || 'unknown';
}

// Landingssiden fra QR-koden viser gaven, før modtageren har en konto.
@Controller('gifts/public')
export class GiftsPublicController {
  constructor(private readonly gifts: GiftsService) {}

  @Get(':code')
  preview(
    @Req() req: Request,
    @Param('code', new ZodValidationPipe(GiftCodeSchema)) code: GiftCode,
  ): Promise<PublicGift> {
    return this.gifts.publicPreview(clientIp(req), code);
  }
}
