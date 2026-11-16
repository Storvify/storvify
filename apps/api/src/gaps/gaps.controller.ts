import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { UpdateGapQuestionSchema, type BookGaps, type UpdateGapQuestion } from '@storvify/shared';
import { BookIdPipe } from '../books/book-id.pipe';
import { AuthGuard, UserId } from '../common/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { GapsService } from './gaps.service';

@Controller('books/:id/gaps')
@UseGuards(AuthGuard)
export class GapsController {
  constructor(private readonly gaps: GapsService) {}

  @Get()
  get(@UserId() userId: string, @Param('id', BookIdPipe) id: string): Promise<BookGaps> {
    return this.gaps.get(userId, id);
  }

  @Post()
  start(@UserId() userId: string, @Param('id', BookIdPipe) id: string): Promise<BookGaps> {
    return this.gaps.start(userId, id);
  }

  @Patch(':questionId')
  update(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Param('questionId', ParseUUIDPipe) questionId: string,
    @Body(new ZodValidationPipe(UpdateGapQuestionSchema)) input: UpdateGapQuestion,
  ): Promise<BookGaps> {
    return this.gaps.update(userId, id, questionId, input);
  }
}
