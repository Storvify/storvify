import { Controller, Get, UseGuards } from '@nestjs/common';
import type { BookOrders } from '@storvify/shared';
import { AuthGuard, UserId } from '../common/auth.guard';
import { OrdersService } from './orders.service';

@Controller('orders')
@UseGuards(AuthGuard)
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  list(@UserId() userId: string): Promise<BookOrders> {
    return this.orders.list(userId);
  }
}
