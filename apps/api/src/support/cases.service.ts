import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import {
  contactRequests,
  profiles,
  supportAttachments,
  supportMessages,
  supportThreads,
  type Db,
} from '@storvify/db';
import {
  SUPPORT_ATTACHMENT_MAX_BYTES,
  SUPPORT_ATTACHMENT_UPLOADS_PER_HOUR,
  SUPPORT_RATE_LIMIT_PER_HOUR,
  SupportAttachmentMimeSchema,
  type AttachmentUrl,
  type CaseStatus,
  type CreateCase,
  type CustomerCase,
  type CustomerCaseDetail,
  type ReplyCase,
  type SupportAttachment,
} from '@storvify/shared';
import { and, count, desc, eq, gt, inArray, isNull, ne, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { DB } from '../db/db.module';
import { SupportStorage } from './support-storage';
import { SupportThreadsService } from './support-threads.service';
import { SupportService } from './support.service';

type Thread = typeof supportThreads.$inferSelect;

export interface UploadedFile {
  name: string;
  mimeType: string;
  file: Buffer;
}

// Kunden ser kun beskeder, der er modtaget eller sendt, aldrig en fejlet mail.
const VISIBLE = ['received', 'sent'] as const;

const caseColumns = {
  thread: supportThreads,
  topic: contactRequests.topic,
  lastDirection: sql<'in' | 'out' | null>`(
    select m.direction from ${supportMessages} m
    where m.thread_id = ${supportThreads.id} and m.status in ('received', 'sent')
    order by m.created_at desc limit 1
  )`,
  unread: sql<boolean>`exists(
    select 1 from ${supportMessages} m
    where m.thread_id = ${supportThreads.id} and m.direction = 'out' and m.status = 'sent'
      and m.created_at > coalesce(${supportThreads.customerReadAt}, '-infinity')
  )`,
};

/**
 * Kundens sager under Hjælp: henvendelser fra "Skriv til os" og mails til
 * support@ fra kundens login-mail. Tråde om en feedback hører til Feedback og
 * vises ikke. En sag, der ikke er kundens, giver 404, så numre ikke kan prøves af.
 */
@Injectable()
export class CasesService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly support: SupportService,
    private readonly threads: SupportThreadsService,
    private readonly storage: SupportStorage,
  ) {}

  async create(userId: string, input: CreateCase): Promise<CustomerCase> {
    const { number } = await this.support.createContactRequest(userId, input);
    return this.summary(userId, number);
  }

  async list(userId: string): Promise<CustomerCase[]> {
    const rows = await this.db
      .select(caseColumns)
      .from(supportThreads)
      .leftJoin(contactRequests, eq(contactRequests.id, supportThreads.contactRequestId))
      .where(this.own(userId))
      .orderBy(desc(supportThreads.lastMessageAt));
    return rows.map(toCase);
  }

  // At åbne sagen markerer vores svar som læst.
  async detail(userId: string, number: number): Promise<CustomerCaseDetail> {
    const thread = await this.ownThread(userId, number);
    await this.db
      .update(supportThreads)
      .set({ customerReadAt: sql`now()` })
      .where(eq(supportThreads.id, thread.id));
    const names = await this.staffNames(thread.id);
    const messages = (await this.threads.messages(thread.id))
      .filter((m) => (VISIBLE as readonly string[]).includes(m.status))
      .map(({ id, direction, text, createdAt, attachments }) => ({
        id,
        direction,
        staffName: names.get(id) ?? null,
        text,
        createdAt,
        attachments,
      }));
    return { ...(await this.summary(userId, number)), messages };
  }

  /**
   * Fornavnet på medarbejderen bag hvert af vores svar, fra profilen.
   * threads.messages falder tilbage til mailen, når der ikke er et navn; den
   * må kunden ikke se, så navnet hentes her for sig.
   */
  private async staffNames(threadId: string): Promise<Map<string, string>> {
    const rows = await this.db
      .select({ id: supportMessages.id, name: profiles.name })
      .from(supportMessages)
      .innerJoin(profiles, eq(profiles.id, supportMessages.sentBy))
      .where(eq(supportMessages.threadId, threadId));
    return new Map(
      rows.flatMap(({ id, name }) => {
        const first = name?.trim().split(/\s+/)[0];
        return first ? [[id, first] as const] : [];
      }),
    );
  }

  // Kundens svar gør sagen ny i admin og åbner den igen, hvis den var lukket.
  async reply(userId: string, number: number, input: ReplyCase): Promise<CustomerCaseDetail> {
    const thread = await this.ownThread(userId, number);
    await this.limit(userId);
    const attachmentIds = [...new Set(input.attachmentIds)];
    await this.db.transaction(async (tx) => {
      const [message] = await tx
        .insert(supportMessages)
        .values({
          threadId: thread.id,
          direction: 'in',
          status: 'received',
          fromEmail: thread.customerEmail,
          fromName: thread.customerName,
          subject: thread.subject,
          body: input.body,
        })
        .returning({ id: supportMessages.id });
      // Kun filer uploadet til denne sag og ikke sendt med en anden besked.
      if (attachmentIds.length > 0) {
        const attached = await tx
          .update(supportAttachments)
          .set({ messageId: message!.id })
          .where(
            and(
              inArray(supportAttachments.id, attachmentIds),
              eq(supportAttachments.threadId, thread.id),
              isNull(supportAttachments.messageId),
            ),
          )
          .returning({ id: supportAttachments.id });
        if (attached.length !== attachmentIds.length)
          throw new BadRequestException('Unknown attachment');
      }
      await tx
        .update(supportThreads)
        .set({ lastMessageAt: sql`now()`, readAt: null, handledAt: null, closedAt: null })
        .where(eq(supportThreads.id, thread.id));
    });
    return this.detail(userId, number);
  }

  /**
   * Gemmer en fil til en besked, kunden er ved at skrive. Filen uploades før
   * rækken, så rækken aldrig peger på en fil, der ikke findes. Indtil beskeden
   * sendes, er message_id null (retention-jobbet rydder op).
   */
  async upload(userId: string, number: number, upload: UploadedFile): Promise<SupportAttachment> {
    const thread = await this.ownThread(userId, number);
    const mimeType = SupportAttachmentMimeSchema.safeParse(upload.mimeType);
    if (!mimeType.success) throw new UnsupportedMediaTypeException();
    if (upload.file.length === 0) throw new BadRequestException('Empty file');
    if (upload.file.length > SUPPORT_ATTACHMENT_MAX_BYTES) throw new PayloadTooLargeException();
    await this.limitUploads(userId);
    const id = randomUUID();
    const storagePath = `${thread.id}/${id}`;
    await this.storage.upload(storagePath, upload.file, mimeType.data);
    const name = upload.name.trim().slice(0, 200) || 'fil';
    const size = upload.file.length;
    await this.db
      .insert(supportAttachments)
      .values({ id, threadId: thread.id, name, mimeType: mimeType.data, size, storagePath });
    return { id, name, mimeType: mimeType.data, size };
  }

  /** En kort URL til en fil i en af kundens egne sager. */
  async attachmentUrl(userId: string, id: string): Promise<AttachmentUrl> {
    const [row] = await this.db
      .select({ storagePath: supportAttachments.storagePath })
      .from(supportAttachments)
      .innerJoin(supportThreads, eq(supportThreads.id, supportAttachments.threadId))
      .where(and(eq(supportAttachments.id, id), this.own(userId)));
    if (!row) throw new NotFoundException();
    return { url: await this.storage.signedUrl(row.storagePath) };
  }

  /** Admin: en kort URL til enhver vedhæftning. */
  async staffAttachmentUrl(id: string): Promise<AttachmentUrl> {
    const [row] = await this.db
      .select({ storagePath: supportAttachments.storagePath })
      .from(supportAttachments)
      .where(eq(supportAttachments.id, id));
    if (!row) throw new NotFoundException();
    return { url: await this.storage.signedUrl(row.storagePath) };
  }

  async ownThread(userId: string, number: number): Promise<Thread> {
    const [thread] = await this.db
      .select()
      .from(supportThreads)
      .where(and(this.own(userId), eq(supportThreads.number, number)));
    if (!thread) throw new NotFoundException();
    return thread;
  }

  private own(userId: string) {
    return and(eq(supportThreads.userId, userId), ne(supportThreads.origin, 'feedback'));
  }

  private async summary(userId: string, number: number): Promise<CustomerCase> {
    const [row] = await this.db
      .select(caseColumns)
      .from(supportThreads)
      .leftJoin(contactRequests, eq(contactRequests.id, supportThreads.contactRequestId))
      .where(and(this.own(userId), eq(supportThreads.number, number)));
    if (!row) throw new NotFoundException();
    return toCase(row);
  }

  // Højst SUPPORT_ATTACHMENT_UPLOADS_PER_HOUR filer den seneste time på tværs
  // af kundens sager, sendt eller ej.
  private async limitUploads(userId: string): Promise<void> {
    const [row] = await this.db
      .select({ count: count() })
      .from(supportAttachments)
      .innerJoin(supportThreads, eq(supportThreads.id, supportAttachments.threadId))
      .where(
        and(
          eq(supportThreads.userId, userId),
          gt(supportAttachments.createdAt, sql`now() - interval '1 hour'`),
        ),
      );
    if ((row?.count ?? 0) >= SUPPORT_ATTACHMENT_UPLOADS_PER_HOUR) {
      throw new HttpException('Too many requests', HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  // Højst SUPPORT_RATE_LIMIT_PER_HOUR beskeder fra appen (uden Message-ID) den
  // seneste time, på tværs af kundens sager.
  private async limit(userId: string): Promise<void> {
    const [row] = await this.db
      .select({ count: count() })
      .from(supportMessages)
      .innerJoin(supportThreads, eq(supportThreads.id, supportMessages.threadId))
      .where(
        and(
          eq(supportThreads.userId, userId),
          eq(supportMessages.direction, 'in'),
          isNull(supportMessages.messageId),
          gt(supportMessages.createdAt, sql`now() - interval '1 hour'`),
        ),
      );
    if ((row?.count ?? 0) >= SUPPORT_RATE_LIMIT_PER_HOUR) {
      throw new HttpException('Too many requests', HttpStatus.TOO_MANY_REQUESTS);
    }
  }
}

function toCase({
  thread,
  topic,
  lastDirection,
  unread,
}: {
  thread: Thread;
  topic: CustomerCase['topic'];
  lastDirection: 'in' | 'out' | null;
  unread: boolean;
}): CustomerCase {
  const status: CaseStatus = thread.closedAt
    ? 'closed'
    : lastDirection === 'out'
      ? 'answered'
      : 'waiting';
  return {
    number: thread.number,
    subject: thread.subject,
    topic,
    status,
    unread,
    createdAt: thread.createdAt.toISOString(),
    lastMessageAt: thread.lastMessageAt.toISOString(),
  };
}
