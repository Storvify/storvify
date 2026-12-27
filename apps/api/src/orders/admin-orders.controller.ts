import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AdminOrderFilterSchema, type AdminOrderFilter, type AdminOrderList } from '@storvify/shared';
import { AuthGuard, StaffGuard } from '../common/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { AdminOrdersService } from './admin-orders.service';

@Controller('admin/orders')
@UseGuards(AuthGuard, StaffGuard)
export class AdminOrdersController {
  constructor(private readonly orders: AdminOrdersService) {}

  @Get()
  list(@Query(new ZodValidationPipe(AdminOrderFilterSchema)) filter: AdminOrderFilter): Promise<AdminOrderList> {
    return this.orders.list(filter);
  }
}
