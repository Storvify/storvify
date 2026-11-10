import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  CreateBookSchema,
  LocaleSchema,
  RenameBookSchema,
  SaveSetupStepSchema,
  type Book,
  type BookSetup,
  type BookMemories,
  type BookStory,
  type CreateBook,
  type Locale,
  type RenameBook,
  type SaveSetupStep,
} from '@storvify/shared';
import { AuthGuard, UserId } from '../common/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { BooksService } from './books.service';

@Controller('books')
@UseGuards(AuthGuard)
export class BooksController {
  constructor(private readonly books: BooksService) {}

  @Get()
  list(@UserId() userId: string): Promise<Book[]> {
    return this.books.list(userId);
  }

  @Get(':id')
  get(@UserId() userId: string, @Param('id', ParseUUIDPipe) id: string): Promise<Book> {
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
    @Param('id', ParseUUIDPipe) id: string,
    @Query('locale', new ZodValidationPipe(LocaleSchema.optional())) locale?: Locale,
  ): Promise<BookStory> {
    return this.books.getStory(userId, id, locale);
  }

  @Get(':id/memories')
  getMemories(
    @UserId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<BookMemories> {
    return this.books.getMemories(userId, id);
  }

  @Get(':id/setup')
  getSetup(@UserId() userId: string, @Param('id', ParseUUIDPipe) id: string): Promise<BookSetup> {
    return this.books.getSetup(userId, id);
  }

  @Post(':id/setup')
  @HttpCode(200)
  saveSetupStep(
    @UserId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(SaveSetupStepSchema)) input: SaveSetupStep,
  ): Promise<Book> {
    return this.books.saveSetupStep(userId, id, input);
  }

  @Patch(':id')
  rename(
    @UserId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(RenameBookSchema)) input: RenameBook,
  ): Promise<Book> {
    return this.books.rename(userId, id, input);
  }

  @Delete(':id')
  @HttpCode(204)
  delete(@UserId() userId: string, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.books.delete(userId, id);
  }

  @Post(':id/write')
  @HttpCode(202)
  async write(@UserId() userId: string, @Param('id', ParseUUIDPipe) id: string) {
    await this.books.retryWriting(userId, id);
    return { queued: true };
  }
}
