import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import {
  AdminPostFilterSchema,
  RequestAiDraftSchema,
  type AiDraftJob,
  type AiDraftStatus,
  type RequestAiDraft,
  CreateCampaignSchema,
  CreateBrandAssetSchema,
  CreateConsentSchema,
  CreateContentIdeaSchema,
  CreateStockPhotoSchema,
  ReorderLibrarySchema,
  ReplyPostCommentSchema,
  RequestBrandUploadSchema,
  RequestPhotoUploadSchema,
  RequestSocialUploadSchema,
  SavePostGroupSchema,
  PostFeedbackSchema,
  SavePostSchema,
  SetContentIdeaStatusSchema,
  SocialBookSearchSchema,
  SocialResultsFilterSchema,
  TranslatePostSchema,
  UpdateBrandAssetSchema,
  UpdateStockPhotoSchema,
  type AdminBrandAsset,
  type AdminBrandAssetList,
  type AdminCampaign,
  type AdminCampaignList,
  type AdminConsent,
  type AdminConsentList,
  type AdminContentIdea,
  type AdminContentIdeaList,
  type AdminPost,
  type AdminPostFilter,
  type AdminPostComment,
  type AdminPostCommentList,
  type AdminPostList,
  type PostFeedback,
  type AdminStockPhoto,
  type AdminStockPhotoList,
  type CreateBrandAsset,
  type CreateCampaign,
  type CreateConsent,
  type CreateContentIdea,
  type CreateStockPhoto,
  type ReorderLibrary,
  type ReplyPostComment,
  type RequestBrandUpload,
  type RequestPhotoUpload,
  type RequestSocialUpload,
  type SavePost,
  type SavePostGroup,
  type SetContentIdeaStatus,
  type SocialBookList,
  type SocialResults,
  type SocialResultsFilter,
  type SocialUpload,
  type TranslatePost,
  type TranslatedPost,
  type UpdateBrandAsset,
  type UpdateStockPhoto,
} from '@storvify/shared';
import { AuthGuard, StaffGuard, UserId } from '../common/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { AiDraftsService } from './ai-drafts.service';
import { BrandAssetsService } from './brand-assets.service';
import { CommentsService } from './comments.service';
import { PhotosService } from './photos.service';
import { SocialService } from './social.service';

// Opslagene, idébanken og samtykkerne i admin. Kun for os (StaffGuard).
@Controller('admin/social')
@UseGuards(AuthGuard, StaffGuard)
export class SocialController {
  constructor(
    private readonly social: SocialService,
    private readonly comments: CommentsService,
    private readonly photos: PhotosService,
    private readonly aiDrafts: AiDraftsService,
    private readonly brand: BrandAssetsService,
  ) {}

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

  @Delete('posts/:id')
  @HttpCode(204)
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.social.remove(id);
  }

  @Get('photos')
  listPhotos(): Promise<AdminStockPhotoList> {
    return this.photos.list();
  }

  @Post('photos/uploads')
  uploadPhoto(@Body(new ZodValidationPipe(RequestPhotoUploadSchema)) input: RequestPhotoUpload): Promise<SocialUpload> {
    return this.photos.requestUpload(input);
  }

  @Post('photos')
  createPhoto(
    @UserId() staffId: string,
    @Body(new ZodValidationPipe(CreateStockPhotoSchema)) input: CreateStockPhoto,
  ): Promise<AdminStockPhoto> {
    return this.photos.create(staffId, input);
  }

  @Put('photos/order')
  @HttpCode(204)
  reorderPhotos(@Body(new ZodValidationPipe(ReorderLibrarySchema)) input: ReorderLibrary): Promise<void> {
    return this.photos.reorder(input);
  }

  @Patch('photos/:id')
  updatePhoto(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateStockPhotoSchema)) input: UpdateStockPhoto,
  ): Promise<AdminStockPhoto> {
    return this.photos.update(id, input);
  }

  @Delete('photos/:id')
  @HttpCode(204)
  removePhoto(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.photos.remove(id);
  }

  @Get('brand-assets')
  listBrandAssets(): Promise<AdminBrandAssetList> {
    return this.brand.list();
  }

  @Post('brand-assets/uploads')
  uploadBrandAsset(@Body(new ZodValidationPipe(RequestBrandUploadSchema)) input: RequestBrandUpload): Promise<SocialUpload> {
    return this.brand.requestUpload(input);
  }

  @Post('brand-assets')
  createBrandAsset(
    @UserId() staffId: string,
    @Body(new ZodValidationPipe(CreateBrandAssetSchema)) input: CreateBrandAsset,
  ): Promise<AdminBrandAsset> {
    return this.brand.create(staffId, input);
  }

  @Put('brand-assets/order')
  @HttpCode(204)
  reorderBrandAssets(@Body(new ZodValidationPipe(ReorderLibrarySchema)) input: ReorderLibrary): Promise<void> {
    return this.brand.reorder(input);
  }

  @Patch('brand-assets/:id')
  updateBrandAsset(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateBrandAssetSchema)) input: UpdateBrandAsset,
  ): Promise<AdminBrandAsset> {
    return this.brand.update(id, input);
  }

  @Post('posts/:id/swap-photo')
  swapPhoto(@Param('id', ParseUUIDPipe) id: string): Promise<AdminPost> {
    return this.photos.swap(id);
  }

  @Put('posts/:id/feedback')
  setFeedback(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(PostFeedbackSchema)) input: PostFeedback,
  ): Promise<AdminPost> {
    return this.social.setFeedback(id, input);
  }

  @Get('feedback')
  feedback(): Promise<AdminPostList> {
    return this.social.feedback();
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
  translate(@Body(new ZodValidationPipe(TranslatePostSchema)) { text }: TranslatePost): Promise<TranslatedPost> {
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

  @Get('comments')
  listComments(): Promise<AdminPostCommentList> {
    return this.comments.list();
  }

  @Post('comments/:id/reply')
  replyComment(
    @UserId() staffId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(ReplyPostCommentSchema)) input: ReplyPostComment,
  ): Promise<AdminPostComment> {
    return this.comments.reply(staffId, id, input);
  }

  @Post('comments/:id/dismiss')
  dismissComment(@UserId() staffId: string, @Param('id', ParseUUIDPipe) id: string): Promise<AdminPostComment> {
    return this.comments.dismiss(staffId, id);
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

  @Post('ai-drafts')
  @HttpCode(202)
  startAiDraft(@Body(new ZodValidationPipe(RequestAiDraftSchema)) input: RequestAiDraft): Promise<AiDraftJob> {
    return this.aiDrafts.start(input);
  }

  @Get('ai-drafts/:jobId')
  aiDraft(@Param('jobId') jobId: string): Promise<AiDraftStatus> {
    return this.aiDrafts.status(jobId);
  }

  @Get('books')
  books(@Query(new ZodValidationPipe(SocialBookSearchSchema)) { q }: { q: string }): Promise<SocialBookList> {
    return this.social.searchBooks(q);
  }
}
