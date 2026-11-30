import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  BookTemplateIdSchema,
  ChooseQuestionSchema,
  CreateBookSchema,
  LocaleSchema,
  RenameBookSchema,
  SaveSetupStepSchema,
  UpdateBookCoverSchema,
  UpdateTopicsSchema,
  SetTopicShapeSchema,
  type Book,
  type BookSetup,
  type BookMemories,
  type BookStory,
  type BookTemplateId,
  type BookTopics,
  type ChooseQuestion,
  type CreateBook,
  type Locale,
  type RenameBook,
  type SaveSetupStep,
  type UpdateBookCover,
  type UpdateTopics,
  type SetTopicShape,
} from '@storvify/shared';
import { AuthGuard, UserId } from '../common/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { BooksService } from './books.service';
import { BookIdPipe } from './book-id.pipe';

@Controller('books')
@UseGuards(AuthGuard)
export class BooksController {
  constructor(private readonly books: BooksService) {}

  @Get()
  list(@UserId() userId: string): Promise<Book[]> {
    return this.books.list(userId);
  }

  // Emnekataloget for en bogtype, til opsætningen før bogen er oprettet.
  @Get('templates/:templateId/topics')
  getTemplateTopics(
    @UserId() userId: string,
    @Param('templateId', new ZodValidationPipe(BookTemplateIdSchema)) templateId: BookTemplateId,
    @Query('locale', new ZodValidationPipe(LocaleSchema)) locale: Locale,
  ): Promise<BookTopics> {
    return this.books.getTemplateTopics(userId, templateId, locale);
  }

  @Get(':id')
  get(@UserId() userId: string, @Param('id', BookIdPipe) id: string): Promise<Book> {
    return this.books.get(userId, id);
  }

  @Post()
  create(
    @UserId() userId: string,
    @Body(new ZodValidationPipe(CreateBookSchema)) input: CreateBook,
  ): Promise<Book> {
    return this.books.create(userId, input);
  }

  @Get(':id/story')
  getStory(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Query('locale', new ZodValidationPipe(LocaleSchema.optional())) locale?: Locale,
  ): Promise<BookStory> {
    return this.books.getStory(userId, id, locale);
  }

  @Get(':id/topics')
  getTopics(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Query('locale', new ZodValidationPipe(LocaleSchema.optional())) locale?: Locale,
  ): Promise<BookTopics> {
    return this.books.getTopics(userId, id, locale);
  }

  @Put(':id/topics')
  updateTopics(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Body(new ZodValidationPipe(UpdateTopicsSchema)) input: UpdateTopics,
    @Query('locale', new ZodValidationPipe(LocaleSchema.optional())) locale?: Locale,
  ): Promise<BookTopics> {
    return this.books.updateTopics(userId, id, input, locale);
  }

  @Put(':id/topics/shape')
  setTopicShape(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Body(new ZodValidationPipe(SetTopicShapeSchema)) input: SetTopicShape,
    @Query('locale', new ZodValidationPipe(LocaleSchema.optional())) locale?: Locale,
  ): Promise<BookStory> {
    return this.books.setTopicShape(userId, id, input.shape, locale);
  }

  @Post(':id/topics/:topic/question')
  @HttpCode(204)
  swapQuestion(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Param('topic') topic: string,
    @Body(new ZodValidationPipe(ChooseQuestionSchema)) input: ChooseQuestion,
  ): Promise<void> {
    return this.books.swapQuestion(userId, id, topic, input.optionKey, input.question);
  }

  @Get(':id/memories')
  getMemories(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
  ): Promise<BookMemories> {
    return this.books.getMemories(userId, id);
  }

  @Get(':id/setup')
  getSetup(@UserId() userId: string, @Param('id', BookIdPipe) id: string): Promise<BookSetup> {
    return this.books.getSetup(userId, id);
  }

  @Post(':id/setup')
  @HttpCode(200)
  saveSetupStep(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Body(new ZodValidationPipe(SaveSetupStepSchema)) input: SaveSetupStep,
  ): Promise<Book> {
    return this.books.saveSetupStep(userId, id, input);
  }

  @Patch(':id')
  rename(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Body(new ZodValidationPipe(RenameBookSchema)) input: RenameBook,
  ): Promise<Book> {
    return this.books.rename(userId, id, input);
  }

  @Patch(':id/cover')
  updateCover(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Body(new ZodValidationPipe(UpdateBookCoverSchema)) input: UpdateBookCover,
  ): Promise<Book> {
    return this.books.updateCover(userId, id, input);
  }

  @Delete(':id')
  @HttpCode(204)
  delete(@UserId() userId: string, @Param('id', BookIdPipe) id: string): Promise<void> {
    return this.books.delete(userId, id);
  }

  @Post(':id/write')
  @HttpCode(202)
  async write(@UserId() userId: string, @Param('id', BookIdPipe) id: string) {
    await this.books.retryWriting(userId, id);
    return { queued: true };
  }
}
