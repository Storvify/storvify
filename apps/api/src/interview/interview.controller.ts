import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  AudioMimeTypeSchema,
  SaveAudioAnswerSchema,
  SaveTextAnswerSchema,
  type InterviewAnswer,
  type SaveAudioAnswer,
  type SaveTextAnswer,
} from '@storvify/shared';
import { AuthGuard, UserId } from '../common/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { InterviewService } from './interview.service';

@Controller('books/:id/interview')
@UseGuards(AuthGuard)
export class InterviewController {
  constructor(private readonly interview: InterviewService) {}

  @Post('answers')
  saveText(
    @UserId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(SaveTextAnswerSchema)) input: SaveTextAnswer,
  ): Promise<InterviewAnswer> {
    return this.interview.saveText(userId, id, input);
  }

  // Lyden er selve body'en (express.raw i main.ts), så den ikke skal pakkes i
  // multipart. Content-Type kan have codecs med ("audio/webm;codecs=opus").
  @Post('answers/audio')
  saveAudio(
    @UserId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Query(new ZodValidationPipe(SaveAudioAnswerSchema)) input: SaveAudioAnswer,
    @Headers('content-type') contentType: string | undefined,
    @Body() audio: unknown,
  ): Promise<InterviewAnswer> {
    const mimeType = AudioMimeTypeSchema.safeParse(contentType?.split(';')[0]?.trim());
    if (!mimeType.success) throw new BadRequestException('Unsupported audio type');
    if (!Buffer.isBuffer(audio) || audio.length === 0) {
      throw new BadRequestException('Missing audio');
    }
    return this.interview.saveAudio(userId, id, input, mimeType.data, audio);
  }
}
