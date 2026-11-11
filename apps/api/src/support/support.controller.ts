import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import {
  CreateContactRequestSchema,
  CreateFeedbackSchema,
  type CreateContactRequest,
  type CreateFeedback,
} from '@storvify/shared';
import { AuthGuard, UserId } from '../common/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { SupportService } from './support.service';

@Controller()
@UseGuards(AuthGuard)
export class SupportController {
  constructor(private readonly support: SupportService) {}

  @Post('feedback')
  @HttpCode(204)
  createFeedback(
    @UserId() userId: string,
    @Body(new ZodValidationPipe(CreateFeedbackSchema)) input: CreateFeedback,
  ): Promise<void> {
    return this.support.createFeedback(userId, input);
  }

  @Post('contact')
  @HttpCode(204)
  async createContactRequest(
    @UserId() userId: string,
    @Body(new ZodValidationPipe(CreateContactRequestSchema)) input: CreateContactRequest,
  ): Promise<void> {
    // Gamle bundles. Den nye app bruger POST /support/cases. Fjernes i et senere deploy.
    await this.support.createContactRequest(userId, input);
  }
}
