import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { SampleModule } from '../sample/sample.module';
import { SupportModule } from '../support/support.module';
import { CustomersController } from './customers.controller';
import { CustomersService } from './customers.service';

@Module({
  imports: [SupportModule, SampleModule, BullModule.registerQueue({ name: QUEUES.gifts })],
  controllers: [CustomersController],
  providers: [CustomersService],
})
export class CustomersModule {}
