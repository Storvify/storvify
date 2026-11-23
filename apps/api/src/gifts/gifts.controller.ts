import { Body, Controller, Get, Headers, HttpCode, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import {
  CreateGiftSchema,
  GiftGreetingSchema,
  GiftCodeSchema,
  UpdateGiftDeliverySchema,
  type Checkout,
  type CreateGift,
  type GiftCode,
  type GiftGreeting,
  type GiftPreview,
  type Gifts,
  type UpdateGiftDelivery,
} from '@storvify/shared';
import { appUrlFor } from '../common/app-url';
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
    @Headers('origin') origin?: string,
  ): Promise<Checkout> {
return this.gifts.checkout(userId, input, email, appUrlFor(origin));
  }

  @Patch(':id/delivery')
  @HttpCode(204)
  updateDelivery(
    @UserId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateGiftDeliverySchema)) input: UpdateGiftDelivery,
  ): Promise<void> {
    return this.gifts.updateDelivery(userId, id, input);
  }

  @Patch(':id/greeting')
  @HttpCode(204)
  updateGreeting(
    @UserId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(GiftGreetingSchema)) input: GiftGreeting,
  ): Promise<void> {
    return this.gifts.updateGreeting(userId, id, input);
  }

  @Get('redeem/:code')
  preview(
    @UserId() userId: string,
    @UserEmail() email: string | undefined,
    @Param('code', new ZodValidationPipe(GiftCodeSchema)) code: GiftCode,
  ): Promise<GiftPreview> {
    return this.gifts.preview(userId, code, email);
  }

  @Post('redeem/:code')
  redeem(
    @UserId() userId: string,
    @UserEmail() email: string | undefined,
    @Param('code', new ZodValidationPipe(GiftCodeSchema)) code: GiftCode,
  ): Promise<GiftPreview> {
    return this.gifts.redeem(userId, code, email);
  }
}
