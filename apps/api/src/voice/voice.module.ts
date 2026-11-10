import { Module } from '@nestjs/common';
import { BooksModule } from '../books/books.module';
import { VoiceController } from './voice.controller';
import { VoiceService } from './voice.service';

@Module({
  imports: [BooksModule],
  controllers: [VoiceController],
  providers: [VoiceService],
})
export class VoiceModule {}
