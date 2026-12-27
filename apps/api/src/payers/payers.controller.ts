import { Body, Controller, Delete, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import {
  AskPayerSchema,
  PayerTokenSchema,
  type AskPayer,
  type OpenPayerLinkResult,
  type PayableBook,
  type PayableBooks,
  type PayerRequest,
} from '@storvify/shared';
import { BookIdPipe } from '../books/book-id.pipe';
import { AuthGuard, UserId } from '../common/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { PayersService } from './payers.service';

// Skaberen beder en voksen betale (books/:id/payer), og den voksne ser og
// svarer (payable-books). Betalingen selv går gennem books/:id/sample.
@Controller()
@UseGuards(AuthGuard)
export class PayersController {
  constructor(private readonly payers: PayersService) {}

  @Get('books/:id/payer')
  current(@UserId() userId: string, @Param('id', BookIdPipe) id: string): Promise<PayerRequest> {
    return this.payers.current(userId, id);
  }

  @Post('books/:id/payer')
  ask(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Body(new ZodValidationPipe(AskPayerSchema)) input: AskPayer,
  ): Promise<PayerRequest> {
    return this.payers.ask(userId, id, input);
  }

  @Delete('books/:id/payer')
  withdraw(@UserId() userId: string, @Param('id', BookIdPipe) id: string): Promise<PayerRequest> {
    return this.payers.withdraw(userId, id);
  }

  @Post('payer-links/:token/open')
  open(
    @UserId() userId: string,
    @Param('token', new ZodValidationPipe(PayerTokenSchema)) token: string,
  ): Promise<OpenPayerLinkResult> {
    return this.payers.open(userId, token);
  }

  @Get('payable-books')
  list(@UserId() userId: string): Promise<PayableBooks> {
    return this.payers.list(userId);
  }

  @Get('payable-books/:id')
  get(@UserId() userId: string, @Param('id', BookIdPipe) id: string): Promise<PayableBook> {
    return this.payers.get(userId, id);
  }

  @Post('payable-books/:id/decline')
  @HttpCode(204)
  decline(@UserId() userId: string, @Param('id', BookIdPipe) id: string): Promise<void> {
    return this.payers.decline(userId, id);
  }
}
