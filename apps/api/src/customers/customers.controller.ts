import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  AdminActionFilterSchema,
  AdminCustomerFilterSchema,
  AdminGiftCardFilterSchema,
  CancelGiftSchema,
  CloseAfterDeathSchema,
  DeleteForNarratorSchema,
  GrantCreditSchema,
  IssueGiftSchema,
  ResendGiftSchema,
  type AdminActionFilter,
  type AdminActionList,
  type AdminCustomerDetail,
  type AdminCustomerFilter,
  type AdminCustomerList,
  type AdminDeathPreview,
  type AdminGiftCardDetail,
  type AdminGiftCardFilter,
  type AdminGiftCardList,
  type CancelGift,
  type CloseAfterDeath,
  type DeleteForNarrator,
  type GrantCredit,
  type IssueGift,
  type ResendGift,
  type BookPrice,
} from '@storvify/shared';
import { AuthGuard, StaffGuard, UserId, UserRole } from '../common/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { AccountService } from '../profiles/account.service';
import { SampleService } from '../sample/sample.service';
import { CustomersService } from './customers.service';

// Kunder, gavekort og loggen i admin (#86). Kun for os (StaffGuard); begge
// roller må både se og ændre, undtagen at tildele kredit, melde et dødsfald og
// slette en overdraget bog for fortælleren (kun superadmin).
@Controller('admin')
@UseGuards(AuthGuard, StaffGuard)
export class CustomersController {
  constructor(
    private readonly customers: CustomersService,
    private readonly sample: SampleService,
    private readonly accounts: AccountService,
  ) {}

  @Get('customers')
  list(
    @Query(new ZodValidationPipe(AdminCustomerFilterSchema)) filter: AdminCustomerFilter,
  ): Promise<AdminCustomerList> {
    return this.customers.list(filter);
  }

  @Get('customers/:id')
  detail(@Param('id', ParseUUIDPipe) id: string, @UserRole() role: unknown): Promise<AdminCustomerDetail> {
    return this.customers.detail(id, role);
  }

  @Post('customers/:id/credit')
  grantCredit(
    @UserId() staffId: string,
    @UserRole() role: unknown,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(GrantCreditSchema)) input: GrantCredit,
  ): Promise<AdminCustomerDetail> {
    return this.customers.grantCredit(staffId, role, id, input);
  }

  @Get('customers/:id/death')
  deathPreview(@UserRole() role: unknown, @Param('id', ParseUUIDPipe) id: string): Promise<AdminDeathPreview> {
    return this.accounts.deathPreview(role, id);
  }

  @Post('customers/:id/death')
  async closeAfterDeath(
    @UserId() staffId: string,
    @UserRole() role: unknown,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(CloseAfterDeathSchema)) input: CloseAfterDeath,
  ): Promise<AdminCustomerDetail> {
    await this.accounts.closeAfterDeath(staffId, role, id, input);
    return this.customers.detail(id, role);
  }

  @Post('customers/:id/books/:bookId/delete-for-narrator')
  async deleteForNarrator(
    @UserId() staffId: string,
    @UserRole() role: unknown,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('bookId', ParseUUIDPipe) bookId: string,
    @Body(new ZodValidationPipe(DeleteForNarratorSchema)) input: DeleteForNarrator,
  ): Promise<AdminCustomerDetail> {
    await this.accounts.deleteForNarrator(staffId, role, id, bookId, input);
    return this.customers.detail(id, role);
  }

  @Get('gift-cards')
  giftCards(
    @Query(new ZodValidationPipe(AdminGiftCardFilterSchema)) filter: AdminGiftCardFilter,
  ): Promise<AdminGiftCardList> {
    return this.customers.giftCards(filter);
  }

  // Grundprisen for en bog (10 sider) fra Stripe, så admin kan vise, hvad et
  // udstedt gavekort er værd. Står før :id, så "price" ikke læses som et id.
  @Get('gift-cards/price')
  giftPrice(): Promise<BookPrice> {
    return this.sample.basePrice();
  }

  @Get('gift-cards/:id')
  giftCard(@Param('id', ParseUUIDPipe) id: string): Promise<AdminGiftCardDetail> {
    return this.customers.giftCard(id);
  }

  @Post('gift-cards')
  issue(
    @UserId() staffId: string,
    @Body(new ZodValidationPipe(IssueGiftSchema)) input: IssueGift,
  ): Promise<AdminGiftCardDetail> {
    return this.customers.issue(staffId, input);
  }

  @Post('gift-cards/:id/resend')
  resend(
    @UserId() staffId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(ResendGiftSchema)) input: ResendGift,
  ): Promise<AdminGiftCardDetail> {
    return this.customers.resend(staffId, id, input);
  }

  @Post('gift-cards/:id/cancel')
  cancel(
    @UserId() staffId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(CancelGiftSchema)) input: CancelGift,
  ): Promise<AdminGiftCardDetail> {
    return this.customers.cancel(staffId, id, input);
  }

  @Get('actions')
  actions(
    @Query(new ZodValidationPipe(AdminActionFilterSchema)) filter: AdminActionFilter,
  ): Promise<AdminActionList> {
    return this.customers.actions(filter);
  }
}
