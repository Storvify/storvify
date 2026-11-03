import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  CreateQuestionSchema,
  UpdateQuestionSchema,
  type CreateQuestion,
  type Question,
  type QuestionBank,
  type UpdateQuestion,
} from '@storvify/shared';
import { AuthGuard, StaffGuard } from '../common/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { QuestionsService } from './questions.service';

// Spørgsmålsbanken i admin. Kun for os (StaffGuard).
@Controller('admin/questions')
@UseGuards(AuthGuard, StaffGuard)
export class QuestionsController {
  constructor(private readonly questions: QuestionsService) {}

  @Get()
  bank(): Promise<QuestionBank> {
    return this.questions.bank();
  }

  @Post()
  create(
    @Body(new ZodValidationPipe(CreateQuestionSchema)) input: CreateQuestion,
  ): Promise<Question> {
    return this.questions.create(input);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateQuestionSchema)) input: UpdateQuestion,
  ): Promise<Question> {
    return this.questions.update(id, input);
  }
}
