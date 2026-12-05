import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import {
  AdminPostFilterSchema,
  CreateCampaignSchema,
  CreateConsentSchema,
  CreateContentIdeaSchema,
  RequestSocialUploadSchema,
  SavePostGroupSchema,
  SavePostSchema,
  SetContentIdeaStatusSchema,
  SocialBookSearchSchema,
  SocialResultsFilterSchema,
  TranslatePostSchema,
  type AdminCampaign,
  type AdminCampaignList,
  type AdminConsent,
  type AdminConsentList,
  type AdminContentIdea,
  type AdminContentIdeaList,
  type AdminPost,
  type AdminPostFilter,
  type AdminPostList,
  type CreateCampaign,
  type CreateConsent,
  type CreateContentIdea,
  type RequestSocialUpload,
  type SavePost,
  type SavePostGroup,
  type SetContentIdeaStatus,
  type SocialBookList,
  type SocialResults,
  type SocialResultsFilter,
  type SocialUpload,
  type TranslatePost,
} from '@storvify/shared';
import { AuthGuard, StaffGuard, UserId } from '../common/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { SocialService } from './social.service';

// Opslagene, idébanken og samtykkerne i admin. Kun for os (StaffGuard).
@Controller('admin/social')
@UseGuards(AuthGuard, StaffGuard)
export class SocialController {
  constructor(private readonly social: SocialService) {}

  @Get('posts')
  list(@Query(new ZodValidationPipe(AdminPostFilterSchema)) filter: AdminPostFilter): Promise<AdminPostList> {
    return this.social.list(filter);
  }

  @Post('posts')
  create(@Body(new ZodValidationPipe(SavePostSchema)) input: SavePost): Promise<AdminPost> {
    return this.social.create(input);
  }

  @Patch('posts/:id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(SavePostSchema)) input: SavePost,
  ): Promise<AdminPost> {
    return this.social.update(id, input);
  }

  @Post('posts/:id/reject')
  reject(@Param('id', ParseUUIDPipe) id: string): Promise<AdminPost> {
    return this.social.reject(id);
  }

  @Post('post-groups')
  saveGroup(@Body(new ZodValidationPipe(SavePostGroupSchema)) input: SavePostGroup): Promise<AdminPostList> {
    return this.social.saveGroup(input);
  }

  @Post('translate')
  translate(@Body(new ZodValidationPipe(TranslatePostSchema)) { text }: TranslatePost): Promise<{ text: string }> {
    return this.social.translate(text);
  }

  @Post('uploads')
  upload(@Body(new ZodValidationPipe(RequestSocialUploadSchema)) input: RequestSocialUpload): Promise<SocialUpload> {
    return this.social.requestUpload(input);
  }

  @Get('consents')
  consents(): Promise<AdminConsentList> {
    return this.social.consents();
  }

  @Post('consents')
  createConsent(
    @UserId() staffId: string,
    @Body(new ZodValidationPipe(CreateConsentSchema)) input: CreateConsent,
  ): Promise<AdminConsent> {
    return this.social.createConsent(staffId, input);
  }

  @Post('consents/:id/revoke')
  revokeConsent(@Param('id', ParseUUIDPipe) id: string): Promise<AdminConsent> {
    return this.social.revokeConsent(id);
  }

  @Get('ideas')
  ideas(): Promise<AdminContentIdeaList> {
    return this.social.ideas();
  }

  @Post('ideas')
  createIdea(
    @UserId() staffId: string,
    @Body(new ZodValidationPipe(CreateContentIdeaSchema)) input: CreateContentIdea,
  ): Promise<AdminContentIdea> {
    return this.social.createIdea(staffId, input);
  }

  @Patch('ideas/:id')
  setIdeaStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(SetContentIdeaStatusSchema)) input: SetContentIdeaStatus,
  ): Promise<AdminContentIdea> {
    return this.social.setIdeaStatus(id, input);
  }

  @Get('results')
  results(@Query(new ZodValidationPipe(SocialResultsFilterSchema)) filter: SocialResultsFilter): Promise<SocialResults> {
    return this.social.results(filter);
  }

  @Get('campaigns')
  campaigns(): Promise<AdminCampaignList> {
    return this.social.campaigns();
  }

  @Post('campaigns')
  createCampaign(
    @UserId() staffId: string,
    @Body(new ZodValidationPipe(CreateCampaignSchema)) input: CreateCampaign,
  ): Promise<AdminCampaign> {
    return this.social.createCampaign(staffId, input);
  }

  @Patch('campaigns/:id')
  updateCampaign(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(CreateCampaignSchema)) input: CreateCampaign,
  ): Promise<AdminCampaign> {
    return this.social.updateCampaign(id, input);
  }

  @Delete('campaigns/:id')
  @HttpCode(204)
  deleteCampaign(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.social.deleteCampaign(id);
  }

  @Post('drafts')
  @HttpCode(202)
  generateDrafts(): Promise<void> {
    return this.social.generateDraftsNow();
  }

  @Get('books')
  books(@Query(new ZodValidationPipe(SocialBookSearchSchema)) { q }: { q: string }): Promise<SocialBookList> {
    return this.social.searchBooks(q);
  }
}
