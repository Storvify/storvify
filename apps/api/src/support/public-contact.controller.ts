import { Body, Controller, HttpCode, Post, Req } from '@nestjs/common';
import { CreatePublicContactSchema, type CreatePublicContact } from '@storvify/shared';
import type { Request } from 'express';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { clientIp } from '../gifts/gifts-public.controller';
import { SupportService } from './support.service';

// Kontaktformularen på landingen (storvify.dk/kontakt), uden login.
@Controller('contact/public')
export class PublicContactController {
  constructor(private readonly support: SupportService) {}

  @Post()
  @HttpCode(204)
  create(
    @Req() req: Request,
    @Body(new ZodValidationPipe(CreatePublicContactSchema)) input: CreatePublicContact,
  ): Promise<void> {
    return this.support.createPublicContact(clientIp(req), input);
  }
}
