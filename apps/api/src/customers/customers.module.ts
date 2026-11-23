import { Module } from '@nestjs/common';
import { SampleModule } from '../sample/sample.module';
import { SupportModule } from '../support/support.module';
import { CustomersController } from './customers.controller';
import { CustomersService } from './customers.service';

@Module({
  imports: [SupportModule, SampleModule],
  controllers: [CustomersController],
  providers: [CustomersService],
})
export class CustomersModule {}
