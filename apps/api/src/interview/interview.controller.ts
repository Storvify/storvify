import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  DictationSchema,
  LocaleSchema,
  ReportFollowUpSchema,
  SaveAudioAnswerSchema,
  SaveTextAnswerSchema,
  UpdateAnswerSchema,
  type Answer,
  type BookAnswers,
  type Dictation,
  type DictationResult,
  type InterviewAnswer,
  type Locale,
  type ReportFollowUp,
  type SaveAudioAnswer,
  type SaveTextAnswer,
  type UpdateAnswer,
} from '@storvify/shared';
import { AuthGuard, UserId } from '../common/auth.guard';
import { rawAudio } from '../common/raw-audio';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { InterviewService } from './interview.service';
import { BookIdPipe } from '../books/book-id.pipe';

@Controller('books/:id/interview')
@UseGuards(AuthGuard)
export class InterviewController {
  constructor(private readonly interview: InterviewService) {}

  @Get('answers')
  listAnswers(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Query('locale', new ZodValidationPipe(LocaleSchema.optional())) locale?: Locale,
  ): Promise<BookAnswers> {
    return this.interview.listAnswers(userId, id, locale);
  }

  @Patch('answers/:answerId')
  updateAnswer(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Param('answerId', ParseUUIDPipe) answerId: string,
    @Body(new ZodValidationPipe(UpdateAnswerSchema)) input: UpdateAnswer,
  ): Promise<Answer> {
    return this.interview.updateAnswer(userId, id, answerId, input);
  }

  @Post('answers/:answerId/retry')
  @HttpCode(204)
  retryTranscription(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Param('answerId', ParseUUIDPipe) answerId: string,
  ): Promise<void> {
    return this.interview.retryTranscription(userId, id, answerId);
  }

  @Post('answers')
  saveText(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Body(new ZodValidationPipe(SaveTextAnswerSchema)) input: SaveTextAnswer,
  ): Promise<InterviewAnswer> {
    return this.interview.saveText(userId, id, input);
  }

  // "Passer ikke?": fortælleren melder et opfølgende spørgsmål (M9).
  @Post('follow-ups/:followUpId/report')
  @HttpCode(204)
  reportFollowUp(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Param('followUpId', ParseUUIDPipe) followUpId: string,
    @Body(new ZodValidationPipe(ReportFollowUpSchema)) input: ReportFollowUp,
  ): Promise<void> {
    return this.interview.reportFollowUp(userId, id, followUpId, input);
  }

  // Lyden er selve body'en (express.raw i main.ts), så den ikke skal pakkes i
  // multipart. Content-Type kan have codecs med ("audio/webm;codecs=opus").
  @Post('answers/audio')
  saveAudio(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Query(new ZodValidationPipe(SaveAudioAnswerSchema)) input: SaveAudioAnswer,
    @Headers('content-type') contentType: string | undefined,
    @Body() body: unknown,
  ): Promise<InterviewAnswer> {
    const { mimeType, audio } = rawAudio(contentType, body);
    return this.interview.saveAudio(userId, id, input, mimeType, audio);
  }

  // Diktering i skriv-svaret: lyden bliver til tekst, som appen sætter ind i
  // feltet. Intet gemmes; brugeren gemmer selv svaret som tekst bagefter.
  @Post('dictation')
  @HttpCode(200)
  dictate(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Query(new ZodValidationPipe(DictationSchema)) input: Dictation,
    @Headers('content-type') contentType: string | undefined,
    @Body() body: unknown,
  ): Promise<DictationResult> {
    const { mimeType, audio } = rawAudio(contentType, body);
    return this.interview.dictate(userId, id, input, mimeType, audio);
  }
}
