import { Body, Controller, Get, Headers, Param, ParseIntPipe, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import {
  CreateCaseSchema,
  ReplyCaseSchema,
  type AttachmentUrl,
  type CreateCase,
  type CustomerCase,
  type CustomerCaseDetail,
  type ReplyCase,
  type SupportAttachment,
} from '@storvify/shared';
import { AuthGuard, UserId } from '../common/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { CasesService } from './cases.service';

// Kundens sager under Hjælp i appen.
@Controller('support')
@UseGuards(AuthGuard)
export class CasesController {
  constructor(private readonly cases: CasesService) {}

  @Post('cases')
  create(
    @UserId() userId: string,
    @Body(new ZodValidationPipe(CreateCaseSchema)) input: CreateCase,
  ): Promise<CustomerCase> {
    return this.cases.create(userId, input);
  }

  @Get('cases')
  list(@UserId() userId: string): Promise<CustomerCase[]> {
    return this.cases.list(userId);
  }

  @Get('cases/:number')
  detail(@UserId() userId: string, @Param('number', ParseIntPipe) number: number): Promise<CustomerCaseDetail> {
    return this.cases.detail(userId, number);
  }

  @Post('cases/:number/messages')
  reply(
    @UserId() userId: string,
    @Param('number', ParseIntPipe) number: number,
    @Body(new ZodValidationPipe(ReplyCaseSchema)) input: ReplyCase,
  ): Promise<CustomerCaseDetail> {
    return this.cases.reply(userId, number, input);
  }

  // Filen er selve body'en (express.raw i main.ts). Navnet står URL-encodet i
  // X-File-Name, fordi headere kun må have ASCII.
  @Post('cases/:number/attachments')
  upload(
    @UserId() userId: string,
    @Param('number', ParseIntPipe) number: number,
    @Headers('content-type') contentType: string | undefined,
    @Headers('x-file-name') fileName: string | undefined,
    @Body() file: unknown,
  ): Promise<SupportAttachment> {
    return this.cases.upload(userId, number, {
      name: decodeName(fileName),
      mimeType: contentType?.split(';')[0]?.trim() ?? '',
      // En type, body-parseren ikke kender, giver ingen Buffer; servicen afviser typen.
      file: Buffer.isBuffer(file) ? file : Buffer.alloc(0),
    });
  }

  @Get('attachments/:id')
  attachmentUrl(@UserId() userId: string, @Param('id', ParseUUIDPipe) id: string): Promise<AttachmentUrl> {
    return this.cases.attachmentUrl(userId, id);
  }
}

function decodeName(name: string | undefined): string {
  try {
    return decodeURIComponent(name ?? '');
  } catch {
    return '';
  }
}
