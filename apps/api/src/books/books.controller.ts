import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { CreateBookSchema, type Book, type CreateBook } from '@storvify/shared';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { BooksService } from './books.service';

@Controller('books')
export class BooksController {
  constructor(private readonly books: BooksService) {}

  @Get()
  list(): Book[] {
    return this.books.list();
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string): Book {
    return this.books.get(id);
  }

  @Post()
  create(@Body(new ZodValidationPipe(CreateBookSchema)) input: CreateBook): Book {
    return this.books.create(input);
  }

  @Post(':id/write')
  @HttpCode(202)
  async write(@Param('id', ParseUUIDPipe) id: string) {
    await this.books.enqueueWriting(id);
    return { queued: true };
  }
}
