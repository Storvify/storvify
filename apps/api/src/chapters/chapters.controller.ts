import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  CreateChapterReportSchema,
  CreateChapterRequestSchema,
  SaveAudioRequestSchema,
  type BookChapters,
  type ChapterRequest,
  type CreateChapterReport,
  type CreateChapterRequest,
  type SaveAudioRequest,
} from '@storvify/shared';
import { AuthGuard, UserId } from '../common/auth.guard';
import { rawAudio } from '../common/raw-audio';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ChaptersService } from './chapters.service';
import { BookIdPipe } from '../books/book-id.pipe';

@Controller('books/:id/chapters')
@UseGuards(AuthGuard)
export class ChaptersController {
  constructor(private readonly chapters: ChaptersService) {}

  @Get()
  get(@UserId() userId: string, @Param('id', BookIdPipe) id: string): Promise<BookChapters> {
    return this.chapters.get(userId, id);
  }

  @Post('approve')
  approve(@UserId() userId: string, @Param('id', BookIdPipe) id: string): Promise<BookChapters> {
    return this.chapters.approve(userId, id);
  }

  // Et ønske om en ændring i ét kapitel. index er kapitlets plads fra 0.
  @Post(':index/requests')
  createRequest(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Param('index', ParseIntPipe) index: number,
    @Body(new ZodValidationPipe(CreateChapterRequestSchema)) input: CreateChapterRequest,
  ): Promise<ChapterRequest> {
    return this.chapters.createRequest(userId, id, index, input);
  }

  // Lyden er selve body'en, som interviewets lydsvar (express.raw i main.ts).
  @Post(':index/requests/audio')
  createAudioRequest(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Param('index', ParseIntPipe) index: number,
    @Query(new ZodValidationPipe(SaveAudioRequestSchema)) input: SaveAudioRequest,
    @Headers('content-type') contentType: string | undefined,
    @Body() body: unknown,
  ): Promise<ChapterRequest> {
    const { mimeType, audio } = rawAudio(contentType, body);
    return this.chapters.createAudioRequest(userId, id, index, input, mimeType, audio);
  }

  // "Anmeld teksten" om ét afsnit.
  @Post(':index/reports')
  @HttpCode(204)
  report(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Param('index', ParseIntPipe) index: number,
    @Body(new ZodValidationPipe(CreateChapterReportSchema)) input: CreateChapterReport,
  ): Promise<void> {
    return this.chapters.report(userId, id, index, input);
  }

  @Post('requests/:requestId/keep')
  keep(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Param('requestId', ParseUUIDPipe) requestId: string,
  ): Promise<BookChapters> {
    return this.chapters.keep(userId, id, requestId);
  }

  @Post('requests/:requestId/discard')
  discard(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Param('requestId', ParseUUIDPipe) requestId: string,
  ): Promise<BookChapters> {
    return this.chapters.discard(userId, id, requestId);
  }
}
