import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import {
  UpdateAnalyticsConsentSchema,
  UpdateDisplaySchema,
  UpdateLocaleSchema,
  UpdateProfileSchema,
  type Profile,
  type UpdateAnalyticsConsent,
  type UpdateDisplay,
  type UpdateLocale,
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

  @Patch()
  update(
    @UserId() userId: string,
    @Body(new ZodValidationPipe(UpdateProfileSchema)) input: UpdateProfile,
  ): Promise<Profile> {
    return this.profiles.complete(userId, input);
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

  @Patch('analytics')
  updateAnalyticsConsent(
    @UserId() userId: string,
    @Body(new ZodValidationPipe(UpdateAnalyticsConsentSchema)) input: UpdateAnalyticsConsent,
  ): Promise<Profile> {
    return this.profiles.updateAnalyticsConsent(userId, input);
  }
}
