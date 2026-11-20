import { Controller, Get, UseGuards } from '@nestjs/common';
import type { AdminAnalytics, AdminMetrics } from '@storvify/shared';
import { AuthGuard, StaffGuard } from '../common/auth.guard';
import { MetricsService } from './metrics.service';

// Tallene på admins overblik. Kun for os (StaffGuard).
@Controller('admin/metrics')
@UseGuards(AuthGuard, StaffGuard)
export class MetricsController {
  constructor(private readonly metrics: MetricsService) {}

  @Get()
  overview(): Promise<AdminMetrics> {
    return this.metrics.overview();
  }

  @Get('analytics')
  analytics(): Promise<AdminAnalytics> {
    return this.metrics.analytics();
  }
}
