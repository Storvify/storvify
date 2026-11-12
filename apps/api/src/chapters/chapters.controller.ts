import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  AudioMimeTypeSchema,
  CreateChapterRequestSchema,
  SaveAudioRequestSchema,
  type BookChapters,
  type ChapterRequest,
  type CreateChapterRequest,
  type SaveAudioRequest,
} from '@storvify/shared';
import { AuthGuard, UserId } from '../common/auth.guard';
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
    @Body() audio: unknown,
  ): Promise<ChapterRequest> {
    const mimeType = AudioMimeTypeSchema.safeParse(contentType?.split(';')[0]?.trim());
    if (!mimeType.success) throw new BadRequestException('Unsupported audio type');
    if (!Buffer.isBuffer(audio) || audio.length === 0) {
      throw new BadRequestException('Missing audio');
    }
    return this.chapters.createAudioRequest(userId, id, index, input, mimeType.data, audio);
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
