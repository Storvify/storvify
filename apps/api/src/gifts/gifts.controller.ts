import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import {
  CreateGiftSchema,
  GiftCodeSchema,
  type Checkout,
  type CreateGift,
  type GiftCode,
  type GiftPreview,
  type Gifts,
} from '@storvify/shared';
import { AuthGuard, UserEmail, UserId } from '../common/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { GiftsService } from './gifts.service';

@Controller('gifts')
@UseGuards(AuthGuard)
export class GiftsController {
  constructor(private readonly gifts: GiftsService) {}

  @Get()
  list(@UserId() userId: string): Promise<Gifts> {
    return this.gifts.list(userId);
  }

  @Post('checkout')
  checkout(
    @UserId() userId: string,
    @UserEmail() email: string | undefined,
    @Body(new ZodValidationPipe(CreateGiftSchema)) input: CreateGift,
  ): Promise<Checkout> {
    return this.gifts.checkout(userId, input, email);
  }

  @Get('redeem/:code')
  preview(
    @UserId() userId: string,
    @Param('code', new ZodValidationPipe(GiftCodeSchema)) code: GiftCode,
  ): Promise<GiftPreview> {
    return this.gifts.preview(userId, code);
  }

  @Post('redeem/:code')
  redeem(
    @UserId() userId: string,
    @Param('code', new ZodValidationPipe(GiftCodeSchema)) code: GiftCode,
  ): Promise<GiftPreview> {
    return this.gifts.redeem(userId, code);
  }
}
