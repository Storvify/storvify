import { InjectQueue } from '@nestjs/bullmq';
import { ConflictException, ForbiddenException, GoneException, Inject, Injectable, Logger } from '@nestjs/common';
import { adminActions, bookHandovers, books, closeAccount, profiles, reopenAccount, type Db } from '@storvify/db';
import {
  accountCutoff,
  canCloseForDeath,
  canDeleteForNarrator,
  canReportDeath,
  HANDOVER_ENABLED,
  JOB_NAMES,
  QUEUES,
  StaffRoleSchema,
  type AccountClosedJob,
  type AdminDeathPreview,
  type CloseAccount,
  type CloseAfterDeath,
  type DeleteForNarrator,
  type HandoverDeletedJob,
} from '@storvify/shared';
import type { Queue } from 'bullmq';
import { and, eq, isNotNull, isNull, or } from 'drizzle-orm';
import { BooksService } from '../books/books.service';
import { authSessions } from '../db/auth-sessions';
import { DB } from '../db/db.module';
import { enqueue } from '../queues/enqueue';
import { revokeApple } from './apple-revoke';
import { HandoverService } from './handover.service';

/** Luk og genåbn brugerens egen konto (docs/DOMAIN.md, "Sletning af konto"). */
@Injectable()
export class AccountService {
  private readonly logger = new Logger(AccountService.name);

  constructor(
    @Inject(DB) private readonly db: Db,
    @InjectQueue(QUEUES.retention) private readonly queue: Queue<AccountClosedJob | HandoverDeletedJob>,
    private readonly books: BooksService,
    private readonly handovers: HandoverService,
  ) {}

  async close(userId: string, role: unknown, { appleCode, handovers = [] }: CloseAccount = {}): Promise<void> {
    if (StaffRoleSchema.safeParse(role).success) throw new ForbiddenException('Staff accounts cannot be closed here');
    const given = await this.handovers.check(userId, handovers);
    const kept = new Set(given.map(({ bookId }) => bookId));
    // Findes, før bøgerne skjules. Familien ser kun færdige bøger, så kun dem skriver
    // vi om, og ikke om dem, der gives videre og stadig kan læses.
    const sharedBookIds = (await this.books.readyBookIds(userId)).filter((id) => !kept.has(id));
    const now = new Date();
    if (!(await closeAccount(this.db, userId, now, given))) return;
    await this.afterClose(userId, sharedBookIds, now);
    // Kontoen er lukket, også hvis Apple siger nej.
    if (appleCode) {
      try {
        await revokeApple(appleCode);
      } catch (error) {
        this.logger.error(`Sign in with Apple not revoked for ${userId}: ${(error as Error).message}`);
      }
    }
  }

  async deathPreview(role: unknown, userId: string): Promise<AdminDeathPreview> {
    this.assertDeath(role);
    return (await this.handovers.forDeath(userId)).preview;
  }

  /** Lukker en afdøds konto fra admin og spørger dem, fortælleren har valgt i "Del bog". */
  async closeAfterDeath(staffId: string, role: unknown, userId: string, { note }: CloseAfterDeath): Promise<void> {
    this.assertDeath(role);
    const { preview, given } = await this.handovers.forDeath(userId);
    if (!canCloseForDeath(preview)) throw new ConflictException('Every finished book needs a chosen person');
    const now = new Date();
    const closed = await this.db.transaction(async (tx) => {
      if (!(await closeAccount(tx, userId, now, given))) return false;
      // Samme tidspunkt som lukningen: sådan kender worker et dødsfald (account-retention.ts).
      await tx.insert(adminActions).values({
        staffId,
        customerId: userId,
        action: 'account_closed_death',
        targetType: 'customer',
        targetId: userId,
        note,
        createdAt: now,
      });
      return true;
    });
    if (!closed) throw new ConflictException('The account is already closed');
    await this.afterClose(userId, [], now);
  }

  /** Sletter en overdraget bog, når fortælleren beder om det. Også når ejeren har lukket sin konto. */
  async deleteForNarrator(
    staffId: string,
    role: unknown,
    ownerId: string,
    bookId: string,
    { note }: DeleteForNarrator,
  ): Promise<void> {
    if (!canDeleteForNarrator(role)) throw new ForbiddenException('Only a superadmin can delete for the narrator');
    await this.db.transaction(async (tx) => {
      const closedAt = tx.select({ at: profiles.closedAt }).from(profiles).where(eq(profiles.id, ownerId));
      const [deleted] = await tx
        .update(books)
        .set({ deletedAt: new Date() })
        .where(
          and(
            eq(books.id, bookId),
            eq(books.creatorId, ownerId),
            isNotNull(books.handedOverAt),
            or(isNull(books.deletedAt), eq(books.deletedAt, closedAt)),
          ),
        )
        .returning({ id: books.id });
      if (!deleted) throw new ConflictException('Not a handed-over book that can be deleted');
      // Er ejeren selv ved at give den videre, falder tilbuddet også bort.
      await tx.delete(bookHandovers).where(eq(bookHandovers.bookId, bookId));
      await tx.insert(adminActions).values({
        staffId,
        customerId: ownerId,
        action: 'handover_deleted',
        targetType: 'book',
        targetId: bookId,
        note,
      });
    });
    // Bogen er slettet, også hvis køen ikke svarer. Så mangler kun mailen.
    try {
      await enqueue(this.queue.add(JOB_NAMES.handoverDeleted, { bookId }, { jobId: `handover-deleted-${bookId}` }));
    } catch (error) {
      this.logger.error(`No mail about the deleted book ${bookId}: ${(error as Error).message}`);
    }
  }

  private assertDeath(role: unknown): void {
    if (!HANDOVER_ENABLED || !canReportDeath(role)) throw new ForbiddenException('Only a superadmin can report a death');
  }

  private async afterClose(userId: string, sharedBookIds: string[], now: Date): Promise<void> {
    await this.db.delete(authSessions).where(eq(authSessions.userId, userId));
    // Kontoen er lukket, også hvis køen ikke svarer. Så mangler kun mailen.
    try {
      await enqueue(
        this.queue.add(
          JOB_NAMES.accountClosed,
          { userId, sharedBookIds },
          { jobId: `account-closed-${userId}-${now.getTime()}` },
        ),
      );
    } catch (error) {
      this.logger.error(`No mail about the closed account ${userId}: ${(error as Error).message}`);
    }
  }

  async reopen(userId: string): Promise<void> {
    if (!(await reopenAccount(this.db, userId, accountCutoff()))) {
      throw new GoneException('The account can no longer be reopened');
    }
  }
}
