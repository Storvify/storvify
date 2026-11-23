import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  CreateQuestionSchema,
  LocaleSchema,
  UpdateQuestionSchema,
  UpdateTranslationSchema,
  type CreateQuestion,
  type Locale,
  type Question,
  type QuestionBank,
  type TranslateMissingResult,
  type TranslationUsage,
  type UpdateQuestion,
  type UpdateTranslation,
} from '@storvify/shared';
import { AuthGuard, StaffGuard, UserId } from '../common/auth.guard';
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

  @Get('usage')
  usage(): Promise<TranslationUsage> {
    return this.questions.usage();
  }

  @Post('translate-missing')
  translateMissing(): Promise<TranslateMissingResult> {
    return this.questions.translateMissing();
  }

  @Post()
  create(
    @UserId() staffId: string,
    @Body(new ZodValidationPipe(CreateQuestionSchema)) input: CreateQuestion,
  ): Promise<Question> {
    return this.questions.create(staffId, input);
  }

  @Patch(':id')
  update(
    @UserId() staffId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateQuestionSchema)) input: UpdateQuestion,
  ): Promise<Question> {
    return this.questions.update(id, staffId, input);
  }

  // Ny maskinoversættelse, også hvis den gamle var gennemlæst.
  @Post(':id/translations/:locale')
  retranslate(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('locale', new ZodValidationPipe(LocaleSchema)) locale: Locale,
  ): Promise<Question> {
    return this.questions.retranslate(id, locale);
  }

  // En rettet oversættelse gemmes som gennemlæst.
  @Put(':id/translations/:locale')
  updateTranslation(
    @UserId() staffId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('locale', new ZodValidationPipe(LocaleSchema)) locale: Locale,
    @Body(new ZodValidationPipe(UpdateTranslationSchema)) input: UpdateTranslation,
  ): Promise<Question> {
    return this.questions.updateTranslation(id, staffId, locale, input);
  }
}
