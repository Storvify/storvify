import { Body, Controller, Delete, Get, Headers, HttpCode, Patch, Post, Put, UseGuards } from '@nestjs/common';
import {
  SetSourcePostSchema,
  UpdateAnalyticsConsentSchema,
  UpdateDisplaySchema,
  UpdateLocaleSchema,
  UpdateNameSchema,
  UpdateProfileSchema,
  type MyCredit,
  type Profile,
  type SetSourcePost,
  type UpdateAnalyticsConsent,
  type UpdateDisplay,
  type UpdateLocale,
  type UpdateName,
  type UpdateProfile,
} from '@storvify/shared';
import { AuthGuard, UserId } from '../common/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ProfilesService } from './profiles.service';

@Controller('me')
@UseGuards(AuthGuard)
export class ProfilesController {
  constructor(private readonly profiles: ProfilesService) {}

  @Get()
  get(@UserId() userId: string): Promise<Profile> {
    return this.profiles.get(userId);
  }

  @Get('credit')
  credit(@UserId() userId: string): Promise<MyCredit> {
    return this.profiles.credit(userId);
  }

  @Patch()
  update(
    @UserId() userId: string,
    @Body(new ZodValidationPipe(UpdateProfileSchema)) input: UpdateProfile,
  ): Promise<Profile> {
    return this.profiles.complete(userId, input);
  }

  @Patch('name')
  updateName(
    @UserId() userId: string,
    @Body(new ZodValidationPipe(UpdateNameSchema)) input: UpdateName,
  ): Promise<Profile> {
    return this.profiles.update(userId, input);
  }

  // Billedet er selve body'en som JPEG (express.raw i main.ts), skåret og
  // skaleret i appen.
  @Put('avatar')
  setAvatar(
    @UserId() userId: string,
    @Headers('content-type') contentType: string | undefined,
    @Body() file: unknown,
  ): Promise<Profile> {
    const mimeType = contentType?.split(';')[0]?.trim() ?? '';
    return this.profiles.setAvatar(userId, mimeType, Buffer.isBuffer(file) ? file : Buffer.alloc(0));
  }

  @Delete('avatar')
  removeAvatar(@UserId() userId: string): Promise<Profile> {
    return this.profiles.removeAvatar(userId);
  }

  @Patch('locale')
  updateLocale(
    @UserId() userId: string,
    @Body(new ZodValidationPipe(UpdateLocaleSchema)) input: UpdateLocale,
  ): Promise<Profile> {
    return this.profiles.updateLocale(userId, input);
  }

  @Patch('display')
  updateDisplay(
    @UserId() userId: string,
    @Body(new ZodValidationPipe(UpdateDisplaySchema)) input: UpdateDisplay,
  ): Promise<Profile> {
    return this.profiles.update(userId, input);
  }

  @Post('onboarded')
  completeOnboarding(@UserId() userId: string): Promise<Profile> {
    return this.profiles.completeOnboarding(userId);
  }

  @Patch('analytics')
  updateAnalyticsConsent(
    @UserId() userId: string,
    @Body(new ZodValidationPipe(UpdateAnalyticsConsentSchema)) input: UpdateAnalyticsConsent,
  ): Promise<Profile> {
    return this.profiles.updateAnalyticsConsent(userId, input);
  }

  // Opslaget, en ny bruger kom fra (SOURCE_POST_COOKIE). Svarer altid 204.
  @Post('source-post')
  @HttpCode(204)
  setSourcePost(
    @UserId() userId: string,
    @Body(new ZodValidationPipe(SetSourcePostSchema)) input: SetSourcePost,
  ): Promise<void> {
    return this.profiles.setSourcePost(userId, input.postId);
  }
}
