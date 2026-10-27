import { Controller, Get, Module } from '@nestjs/common';
import type { Health } from '@storvify/shared';

@Controller('health')
class HealthController {
  @Get()
  get(): Health {
    return { status: 'ok', service: 'api', time: new Date().toISOString() };
  }
}

@Module({ controllers: [HealthController] })
export class HealthModule {}
