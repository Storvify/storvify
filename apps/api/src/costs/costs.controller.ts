import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, UseGuards } from '@nestjs/common';
import {
  SaveFixedCostSchema,
  SetCostsFromSchema,
  type AdminCostReport,
  type FixedCost,
  type SaveFixedCost,
  type SetCostsFrom,
} from '@storvify/shared';
import { AuthGuard, StaffGuard, UserId } from '../common/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { CostsService } from './costs.service';

// Omkostninger, dækningsbidrag og faste udgifter i admin (#107). Kun staff.
@Controller('admin/costs')
@UseGuards(AuthGuard, StaffGuard)
export class CostsController {
  constructor(private readonly costs: CostsService) {}

  @Get()
  report(): Promise<AdminCostReport> {
    return this.costs.report();
  }

  // Datoen, omkostningerne tæller fra; null tæller alt med.
  @Put('start')
  @HttpCode(204)
  setCountsFrom(
    @UserId() userId: string,
    @Body(new ZodValidationPipe(SetCostsFromSchema)) input: SetCostsFrom,
  ): Promise<void> {
    return this.costs.setCountsFrom(userId, input);
  }

  @Post('fixed')
  addFixed(
    @UserId() userId: string,
    @Body(new ZodValidationPipe(SaveFixedCostSchema)) input: SaveFixedCost,
  ): Promise<FixedCost> {
    return this.costs.addFixed(userId, input);
  }

  @Put('fixed/:id')
  updateFixed(
    @UserId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(SaveFixedCostSchema)) input: SaveFixedCost,
  ): Promise<FixedCost> {
    return this.costs.updateFixed(userId, id, input);
  }

  @Delete('fixed/:id')
  @HttpCode(204)
  removeFixed(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.costs.removeFixed(id);
  }
}
