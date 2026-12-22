import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Req,
  UseGuards,
  type RawBodyRequest,
} from '@nestjs/common';
import {
  AppPaymentInputSchema,
  CheckoutInputSchema,
  SampleVoiceSchema,
  type AppPayment,
  type AppPaymentInput,
  type BookSample,
  type Checkout,
  type CheckoutInput,
  type SampleVoice,
} from '@storvify/shared';
import type { Request } from 'express';
import { appUrlFor } from '../common/app-url';
import { AuthGuard, UserEmail, UserId } from '../common/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { SampleService } from './sample.service';
import { BookIdPipe } from '../books/book-id.pipe';

@Controller('books/:id/sample')
@UseGuards(AuthGuard)
export class SampleController {
  constructor(private readonly sample: SampleService) {}

  @Get()
  get(@UserId() userId: string, @Param('id', BookIdPipe) id: string): Promise<BookSample> {
    return this.sample.get(userId, id);
  }

  @Post('voices/:voice')
  requestVoice(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Param('voice', new ZodValidationPipe(SampleVoiceSchema)) voice: SampleVoice,
  ): Promise<BookSample> {
    return this.sample.requestVoice(userId, id, voice);
  }

  @Post('checkout')
  checkout(
    @UserId() userId: string,
    @UserEmail() email: string | undefined,
    @Param('id', BookIdPipe) id: string,
    @Body(new ZodValidationPipe(CheckoutInputSchema)) input: CheckoutInput,
    @Headers('origin') origin?: string,
  ): Promise<Checkout> {
    return this.sample.checkout(userId, id, appUrlFor(origin), input, email);
  }

  @Post('payment')
  pay(
    @UserId() userId: string,
    @UserEmail() email: string | undefined,
    @Param('id', BookIdPipe) id: string,
    @Body(new ZodValidationPipe(AppPaymentInputSchema)) input: AppPaymentInput,
  ): Promise<AppPayment> {
    return this.sample.pay(userId, id, input, email);
  }

  // Fluebenet over "Betal": sendes lige før Stripe bekræfter betalingen.
  @Post('checkout/waive-withdrawal')
  @HttpCode(204)
  waiveWithdrawal(@UserId() userId: string, @Param('id', BookIdPipe) id: string): Promise<void> {
    return this.sample.waiveWithdrawal(userId, id);
  }
}

// Stripe kalder uden login. Signaturen over den rå body er adgangskontrollen.
@Controller('stripe')
export class StripeController {
  constructor(private readonly sample: SampleService) {}

  @Post('webhook')
  @HttpCode(200)
  async webhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature: string | undefined,
  ): Promise<void> {
    if (!req.rawBody || !signature) throw new BadRequestException('Missing signature');
    await this.sample.webhook(req.rawBody, signature);
  }
}
