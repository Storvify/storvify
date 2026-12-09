import { InjectQueue } from '@nestjs/bullmq';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { postComments, posts, type Db } from '@storvify/db';
import {
  ACTIVE_COMMENT_STATUSES,
  QUEUES,
  REPLY_POST_COMMENT,
  type AdminPostComment,
  type AdminPostCommentList,
  type ReplyPostComment,
} from '@storvify/shared';
import type { Queue } from 'bullmq';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { DB } from '../db/db.module';

// Så mange håndterede kommentarer vises under de åbne.
const HANDLED = 20;

const columns = {
  id: postComments.id,
  postId: postComments.postId,
  postCaption: posts.caption,
  profile: posts.profile,
  platform: postComments.platform,
  author: postComments.author,
  body: postComments.body,
  commentedAt: postComments.commentedAt,
  suggestion: postComments.suggestion,
  status: postComments.status,
  reply: postComments.reply,
  lastError: postComments.lastError,
};

// Kun disse kan besvares eller lægges væk. Et svar på vej eller sendt kan ikke.
const ANSWERABLE = ['open', 'failed'] as const;

/**
 * Kommentarer på vores opslag (post_comments), som workeren henter hvert
 * kvarter. Vi svarer eller lægger dem væk; et svar sendes af workeren
 * (REPLY_POST_COMMENT). Kun for os (StaffGuard i controlleren).
 */
@Injectable()
export class CommentsService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @InjectQueue(QUEUES.socialComments) private readonly queue: Queue,
  ) {}

  /** De åbne, fejlede og dem på vej, nyeste først, og de seneste håndterede. */
  async list(): Promise<AdminPostCommentList> {
    const select = () => this.db.select(columns).from(postComments).innerJoin(posts, eq(posts.id, postComments.postId));
    const [active, handled] = await Promise.all([
      select()
        .where(inArray(postComments.status, ACTIVE_COMMENT_STATUSES))
        .orderBy(desc(postComments.commentedAt)),
      select()
        .where(inArray(postComments.status, ['replied', 'dismissed']))
        .orderBy(desc(sql`coalesce(${postComments.handledAt}, ${postComments.commentedAt})`))
        .limit(HANDLED),
    ]);
    const items = [...active, ...handled].map((row) => ({ ...row, commentedAt: row.commentedAt.toISOString() }));
    return { items, waiting: active.filter((c) => c.status !== 'sending').length };
  }

  /** Lægger svaret i køen. Workeren sender det og sætter status. */
  async reply(staffId: string, id: string, input: ReplyPostComment): Promise<AdminPostComment> {
    const [row] = await this.db
      .update(postComments)
      .set({ status: 'sending', reply: input.text, lastError: null, handledBy: staffId })
      .where(and(eq(postComments.id, id), inArray(postComments.status, ANSWERABLE)))
      .returning({ id: postComments.id });
    if (!row) throw new NotFoundException();
    await this.queue.add(REPLY_POST_COMMENT, { commentId: id }, { removeOnComplete: true, removeOnFail: true });
    return this.comment(id);
  }

  /** Kommentaren behøver intet svar. */
  async dismiss(staffId: string, id: string): Promise<AdminPostComment> {
    const [row] = await this.db
      .update(postComments)
      .set({ status: 'dismissed', handledBy: staffId, handledAt: new Date() })
      .where(and(eq(postComments.id, id), inArray(postComments.status, ANSWERABLE)))
      .returning({ id: postComments.id });
    if (!row) throw new NotFoundException();
    return this.comment(id);
  }

  private async comment(id: string): Promise<AdminPostComment> {
    const [row] = await this.db
      .select(columns)
      .from(postComments)
      .innerJoin(posts, eq(posts.id, postComments.postId))
      .where(eq(postComments.id, id));
    if (!row) throw new NotFoundException();
    return { ...row, commentedAt: row.commentedAt.toISOString() };
  }
}
