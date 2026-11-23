import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { UpdateFactSchema, type BookFacts, type UpdateFact } from '@storvify/shared';
import { AuthGuard, UserId } from '../common/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { FactsService } from './facts.service';
import { BookIdPipe } from '../books/book-id.pipe';

@Controller('books/:id/facts')
@UseGuards(AuthGuard)
export class FactsController {
  constructor(private readonly facts: FactsService) {}

  @Get()
  get(@UserId() userId: string, @Param('id', BookIdPipe) id: string): Promise<BookFacts> {
    return this.facts.get(userId, id);
  }

  @Post()
  start(@UserId() userId: string, @Param('id', BookIdPipe) id: string): Promise<BookFacts> {
    return this.facts.start(userId, id);
  }

  @Patch(':factId')
  update(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Param('factId', ParseUUIDPipe) factId: string,
    @Body(new ZodValidationPipe(UpdateFactSchema)) input: UpdateFact,
  ): Promise<BookFacts> {
    return this.facts.update(userId, id, factId, input);
  }

  @Delete(':factId')
  remove(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Param('factId', ParseUUIDPipe) factId: string,
  ): Promise<BookFacts> {
    return this.facts.remove(userId, id, factId);
  }

  @Post('approve')
  approve(@UserId() userId: string, @Param('id', BookIdPipe) id: string): Promise<BookFacts> {
    return this.facts.approve(userId, id);
  }
}
