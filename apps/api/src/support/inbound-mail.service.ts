import { Inject, Injectable } from '@nestjs/common';
import { feedback, supportMessages, supportThreads, type Db } from '@storvify/db';
import { normalizeMessageId, parseReplyToken, type InboundMail } from '@storvify/shared';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { authUsersWithEmail } from '../db/auth-users';
import { DB } from '../db/db.module';
import { SupportThreadsService, type Tx } from './support-threads.service';

/** Hvad der skete med en indgående mail. */
export type InboundResult = 'duplicate' | 'token' | 'reply' | 'new';

class Duplicate extends Error {}

/**
 * Mails fra Cloudflare-Workeren. Idempotent på Message-ID: Workeren kan sende
 * den samme mail flere gange. Tråden findes ud fra tokenet i reply-adressen,
 * så In-Reply-To/References mod vores udgående mails, og ellers bliver det en
 * ny tråd på afsenderens mail.
 */
@Injectable()
export class InboundMailService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly threads: SupportThreadsService,
  ) {}

  async receive(mail: InboundMail): Promise<InboundResult> {
    const messageId = normalizeMessageId(mail.messageId);
    try {
      return await this.db.transaction(async (tx) => {
        if (await this.exists(tx, messageId)) throw new Duplicate();
        const { threadId, result } = await this.findOrCreateThread(tx, mail);
        const [inserted] = await tx
          .insert(supportMessages)
          .values({
            threadId,
            direction: 'in',
            status: 'received',
            fromEmail: mail.from,
            fromName: mail.fromName,
            subject: mail.subject,
            body: mail.text,
            html: mail.html,
            messageId,
          })
          .onConflictDoNothing()
          .returning({ id: supportMessages.id });
        // En anden levering af samme mail nåede først. Rul en evt. ny tråd tilbage.
        if (!inserted) throw new Duplicate();
        // Et nyt svar fra kunden gør tråden ny igen i admin og åbner en lukket
        // sag igen. Hører tråden til
        // en feedback, vises den kun på Feedback, så feedbacken bliver ulæst.
        const [thread] = await tx
          .update(supportThreads)
          .set({ lastMessageAt: sql`now()`, readAt: null, handledAt: null, closedAt: null })
          .where(eq(supportThreads.id, threadId))
          .returning({ feedbackId: supportThreads.feedbackId });
        if (thread?.feedbackId) {
          await tx.update(feedback).set({ readAt: null }).where(eq(feedback.id, thread.feedbackId));
        }
        return result;
      });
    } catch (error) {
      if (error instanceof Duplicate) return 'duplicate';
      throw error;
    }
  }

  private async exists(tx: Tx, messageId: string): Promise<boolean> {
    const [row] = await tx
      .select({ id: supportMessages.id })
      .from(supportMessages)
      .where(eq(supportMessages.messageId, messageId));
    return Boolean(row);
  }

  private async findOrCreateThread(tx: Tx, mail: InboundMail): Promise<{ threadId: string; result: InboundResult }> {
    const token = parseReplyToken(mail.to);
    if (token) {
      const [thread] = await tx
        .select({ id: supportThreads.id })
        .from(supportThreads)
        .where(eq(supportThreads.replyToken, token));
      if (thread) return { threadId: thread.id, result: 'token' };
    }

    const ids = [mail.inReplyTo, ...mail.references].filter((id): id is string => Boolean(id)).map(normalizeMessageId);
    if (ids.length > 0) {
      const [message] = await tx
        .select({ threadId: supportMessages.threadId })
        .from(supportMessages)
        .where(and(eq(supportMessages.direction, 'out'), inArray(supportMessages.messageId, ids)))
        .limit(1);
      if (message) return { threadId: message.threadId, result: 'reply' };
    }

    const email = mail.from.trim().toLowerCase();
    const [user] = await tx
      .select({ id: authUsersWithEmail.id })
      .from(authUsersWithEmail)
      .where(sql`lower(${authUsersWithEmail.email}) = ${email}`)
      .limit(1);
    const thread = await this.threads.create(tx, {
      origin: 'mail',
      customerEmail: email,
      customerName: mail.fromName,
      userId: user?.id ?? null,
      subject: mail.subject.trim(),
    });
    return { threadId: thread.id, result: 'new' };
  }
}
