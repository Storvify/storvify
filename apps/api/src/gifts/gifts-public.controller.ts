import { Controller, Get, Param, Req } from '@nestjs/common';
import { GiftCodeSchema, type GiftCode, type PublicGift } from '@storvify/shared';
import type { Request } from 'express';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { GiftsService } from './gifts.service';

/**
 * Klientens IP til rate-limit. api.storvify.com ligger bag Cloudflare, som
 * sætter cf-connecting-ip til den besøgendes adresse. Ellers lægger Traefik
 * den adresse, den ser, sidst i x-forwarded-for; de første værdier kan
 * klienten selv skrive.
 */
export function clientIp(req: Request): string {
  const cloudflare = req.headers['cf-connecting-ip'];
  if (typeof cloudflare === 'string' && cloudflare) return cloudflare;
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
