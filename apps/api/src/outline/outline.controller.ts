import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ChooseOutlineSchema, type BookOutline, type ChooseOutline } from '@storvify/shared';
import { AuthGuard, UserId } from '../common/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { OutlineService } from './outline.service';
import { BookIdPipe } from '../books/book-id.pipe';

@Controller('books/:id/outline')
@UseGuards(AuthGuard)
export class OutlineController {
  constructor(private readonly outline: OutlineService) {}

  @Get()
  get(@UserId() userId: string, @Param('id', BookIdPipe) id: string): Promise<BookOutline> {
    return this.outline.get(userId, id);
  }

  @Post()
  retry(@UserId() userId: string, @Param('id', BookIdPipe) id: string): Promise<BookOutline> {
    return this.outline.retry(userId, id);
  }

  @Post('choose')
  choose(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Body(new ZodValidationPipe(ChooseOutlineSchema)) input: ChooseOutline,
  ): Promise<BookOutline> {
    return this.outline.choose(userId, id, input.index);
  }
}
