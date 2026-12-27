import { InjectQueue } from '@nestjs/bullmq';
import { ForbiddenException, GoneException, Inject, Injectable, Logger } from '@nestjs/common';
import { closeAccount, reopenAccount, type Db } from '@storvify/db';
import { accountCutoff, JOB_NAMES, QUEUES, StaffRoleSchema, type AccountClosedJob, type CloseAccount } from '@storvify/shared';
import type { Queue } from 'bullmq';
import { eq } from 'drizzle-orm';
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
    @InjectQueue(QUEUES.retention) private readonly queue: Queue<AccountClosedJob>,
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
    // Kontoen er lukket, også hvis Apple siger nej.
    if (appleCode) {
      try {
        await revokeApple(appleCode);
      } catch (error) {
        this.logger.error(`Sign in with Apple not revoked for ${userId}: ${(error as Error).message}`);
      }
    }
  }

  async reopen(userId: string): Promise<void> {
    if (!(await reopenAccount(this.db, userId, accountCutoff()))) {
      throw new GoneException('The account can no longer be reopened');
    }
  }
}
