import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import {
  RefundFilterSchema,
  RejectRefundSchema,
  RequestRefundSchema,
  type Refund,
  type RefundFilter,
  type RefundList,
  type RejectRefund,
  type RequestRefund,
} from '@storvify/shared';
import { AuthGuard, StaffGuard, UserId, UserRole } from '../common/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { RefundsService } from './refunds.service';

// Refusioner i admin (#86). Alle fra staff kan se og anmode; kun en
// superadmin kan godkende og afvise (tjekkes i RefundsService).
@Controller('admin/refunds')
@UseGuards(AuthGuard, StaffGuard)
export class RefundsController {
  constructor(private readonly refunds: RefundsService) {}

  @Get()
  list(
    @UserRole() role: unknown,
    @Query(new ZodValidationPipe(RefundFilterSchema)) filter: RefundFilter,
  ): Promise<RefundList> {
    return this.refunds.list(role, filter);
  }

  @Post()
  request(
    @UserId() userId: string,
    @UserRole() role: unknown,
    @Body(new ZodValidationPipe(RequestRefundSchema)) input: RequestRefund,
  ): Promise<Refund> {
    return this.refunds.request(userId, role, input);
  }

  @Post(':id/approve')
  approve(
    @UserId() userId: string,
    @UserRole() role: unknown,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Refund> {
    return this.refunds.approve(userId, role, id);
  }

  @Post(':id/reject')
  reject(
    @UserId() userId: string,
    @UserRole() role: unknown,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(RejectRefundSchema)) input: RejectRefund,
  ): Promise<Refund> {
    return this.refunds.reject(userId, role, id, input);
  }
}
