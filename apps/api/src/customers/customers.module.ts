import { Module } from '@nestjs/common';
import { SupportModule } from '../support/support.module';
import { CustomersController } from './customers.controller';
import { CustomersService } from './customers.service';

@Module({
  imports: [SupportModule],
  controllers: [CustomersController],
  providers: [CustomersService],
})
export class CustomersModule {}
