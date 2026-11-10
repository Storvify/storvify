import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  AudioMimeTypeSchema,
  SaveVoiceSampleSchema,
  type BookVoice,
  type SaveVoiceSample,
} from '@storvify/shared';
import { AuthGuard, UserId } from '../common/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { VoiceService } from './voice.service';

@Controller('books/:id/voice')
@UseGuards(AuthGuard)
export class VoiceController {
  constructor(private readonly voice: VoiceService) {}

  @Get()
  get(@UserId() userId: string, @Param('id', ParseUUIDPipe) id: string): Promise<BookVoice> {
    return this.voice.get(userId, id);
  }

  @Post('text')
  chooseText(@UserId() userId: string, @Param('id', ParseUUIDPipe) id: string): Promise<BookVoice> {
    return this.voice.chooseText(userId, id);
  }

  // Lyden er selve body'en (express.raw i main.ts), ligesom svarene i interviewet.
  @Post('sample')
  saveSample(
    @UserId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Query(new ZodValidationPipe(SaveVoiceSampleSchema)) input: SaveVoiceSample,
    @Headers('content-type') contentType: string | undefined,
    @Body() audio: unknown,
  ): Promise<BookVoice> {
    const mimeType = AudioMimeTypeSchema.safeParse(contentType?.split(';')[0]?.trim());
    if (!mimeType.success) throw new BadRequestException('Unsupported audio type');
    if (!Buffer.isBuffer(audio) || audio.length === 0) {
      throw new BadRequestException('Missing audio');
    }
    return this.voice.saveSample(userId, id, input, mimeType.data, audio);
  }
}
