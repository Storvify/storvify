import { Body, Controller, Get, Param, ParseIntPipe, Post, UseGuards } from '@nestjs/common';
import {
  CreateCaseSchema,
  ReplyCaseSchema,
  type CreateCase,
  type CustomerCase,
  type CustomerCaseDetail,
  type ReplyCase,
} from '@storvify/shared';
import { AuthGuard, UserId } from '../common/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { CasesService } from './cases.service';

// Kundens sager under Hjælp i appen.
@Controller('support/cases')
@UseGuards(AuthGuard)
export class CasesController {
  constructor(private readonly cases: CasesService) {}

  @Post()
  create(
    @UserId() userId: string,
    @Body(new ZodValidationPipe(CreateCaseSchema)) input: CreateCase,
  ): Promise<CustomerCase> {
    return this.cases.create(userId, input);
  }

  @Get()
  list(@UserId() userId: string): Promise<CustomerCase[]> {
    return this.cases.list(userId);
  }

  @Get(':number')
  detail(@UserId() userId: string, @Param('number', ParseIntPipe) number: number): Promise<CustomerCaseDetail> {
    return this.cases.detail(userId, number);
  }

  @Post(':number/messages')
  reply(
    @UserId() userId: string,
    @Param('number', ParseIntPipe) number: number,
    @Body(new ZodValidationPipe(ReplyCaseSchema)) input: ReplyCase,
  ): Promise<CustomerCaseDetail> {
    return this.cases.reply(userId, number, input);
  }
}
