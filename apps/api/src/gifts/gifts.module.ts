import { Module } from '@nestjs/common';
import { SampleModule } from '../sample/sample.module';
import { GiftsController } from './gifts.controller';
import { GiftsService } from './gifts.service';

@Module({
  imports: [SampleModule],
  controllers: [GiftsController],
  providers: [GiftsService],
})
export class GiftsModule {}
