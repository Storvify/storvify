import { Inject, Injectable } from '@nestjs/common';
import { feedback, supportMessages, supportThreads, type Db } from '@storvify/db';
import { normalizeMessageId, parseReplyToken, type InboundMail } from '@storvify/shared';
import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { userIdByEmail } from '../db/auth-users';
import { DB } from '../db/db.module';
import { SupportThreadsService, type Tx } from './support-threads.service';

/** Hvad der skete med en indgående mail. */
type InboundResult = 'duplicate' | 'token' | 'reply' | 'open' | 'new';

class Duplicate extends Error {}

/**
 * Mails fra Cloudflare-Workeren. Idempotent på Message-ID: Workeren kan sende
 * den samme mail flere gange. Tråden findes ud fra tokenet i en gammel
 * reply-adresse, så In-Reply-To/References mod vores udgående mails, så
 * afsenderens seneste åbne tråd, og ellers bliver det en ny tråd.
 * Afsenderadressen kan forfalskes. Kun en afsender, Cloudflare har bekræftet,
 * kommer ind i en åben sag eller bliver koblet til en konto; ellers ville en
 * fremmed kunne skrive i kundens sag og i kundens app under Hjælp.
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

    // Svar uden headere (ny mail, anden klient, bekræftelsen på en sag, som
    // ikke gemmes som besked) lander i kundens seneste åbne tråd.
    const email = mail.from.trim().toLowerCase();
    if (mail.senderVerified) {
      const [open] = await tx
        .select({ id: supportThreads.id })
        .from(supportThreads)
        .where(and(sql`lower(${supportThreads.customerEmail}) = ${email}`, isNull(supportThreads.closedAt)))
        .orderBy(desc(supportThreads.lastMessageAt))
        .limit(1);
      if (open) return { threadId: open.id, result: 'open' };
    }

    const userId = mail.senderVerified ? await userIdByEmail(tx, email) : null;
    const thread = await this.threads.create(tx, {
      origin: 'mail',
      customerEmail: email,
      customerName: mail.fromName,
      userId,
      subject: mail.subject.trim(),
    });
    return { threadId: thread.id, result: 'new' };
  }
}
