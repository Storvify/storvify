import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  AudioMimeTypeSchema,
  ChooseStockVoiceSchema,
  SaveVoiceConsentSchema,
  SaveVoiceSampleSchema,
  type BookVoice,
  type ChooseStockVoice,
  type SaveVoiceConsent,
  type SaveVoiceSample,
} from '@storvify/shared';
import { AuthGuard, UserId } from '../common/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { VoiceService } from './voice.service';
import { BookIdPipe } from '../books/book-id.pipe';

@Controller('books/:id/voice')
@UseGuards(AuthGuard)
export class VoiceController {
  constructor(private readonly voice: VoiceService) {}

  @Get()
  get(@UserId() userId: string, @Param('id', BookIdPipe) id: string): Promise<BookVoice> {
    return this.voice.get(userId, id);
  }

  // Ida eller Mads. Ældre apps sender ingen body; så bliver det Ida.
  @Post('text')
  chooseText(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Body(new ZodValidationPipe(ChooseStockVoiceSchema)) input: ChooseStockVoice,
  ): Promise<BookVoice> {
    return this.voice.chooseText(userId, id, input);
  }

  @Post('consent')
  consent(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Body(new ZodValidationPipe(SaveVoiceConsentSchema)) input: SaveVoiceConsent,
  ): Promise<BookVoice> {
    return this.voice.consent(userId, id, input);
  }

  @Post('own')
  chooseOwn(@UserId() userId: string, @Param('id', BookIdPipe) id: string): Promise<BookVoice> {
    return this.voice.chooseOwn(userId, id);
  }

  // Lyden er selve body'en (express.raw i main.ts), ligesom svarene i interviewet.
  @Post('sample')
  saveSample(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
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
