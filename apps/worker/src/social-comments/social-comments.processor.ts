import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger, type OnModuleInit } from '@nestjs/common';
import { postComments, posts, type Db } from '@storvify/db';
import { commentRepliesDaV1 } from '@storvify/prompts';
import {
  FETCH_POST_COMMENTS,
  POST_COMMENT_DAYS,
  POST_COMMENT_KEEP_DAYS,
  PostProfileSchema,
  QUEUES,
  REPLY_POST_COMMENT,
  type PostPlatform,
  type PostProfile,
} from '@storvify/shared';
import type { Job, Queue } from 'bullmq';
import { and, eq, gte, inArray, isNull, lt } from 'drizzle-orm';
import { z } from 'zod';
import { marketingAiHooks } from '../ai/budget';
import { marketingClaude } from '../ai/claude';
import { parse, type AiHooks } from '../ai/steps';
import { DB } from '../db/db.module';
import { scheduleInProduction } from '../schedule';
import {
  facebookComments,
  instagramComments,
  instagramUsername,
  replyFacebook,
  replyInstagram,
  type MetaComment,
} from '../social/meta';

const DAY_MS = 24 * 60 * 60 * 1000;

// Så mange forslag i ét kald. Resten tages næste kvarter.
const SUGGEST_BATCH = 30;

const RepliesSchema = z.object({ replies: z.array(z.object({ id: z.string(), reply: z.string() })) });

/**
 * Kommentarer på vores opslag. Hvert kvarter hentes nye kommentarer på opslag
 * udgivet de seneste POST_COMMENT_DAYS dage, Claude foreslår et svar, og
 * håndterede kommentarer ældre end POST_COMMENT_KEEP_DAYS ryddes. Vi svarer
 * eller lægger dem væk i admin; api'en lægger så REPLY_POST_COMMENT i køen,
 * og svaret sendes herfra. Intet svar sendes uden et menneske.
 */
@Processor(QUEUES.socialComments)
export class SocialCommentsProcessor extends WorkerHost implements OnModuleInit {
  private readonly logger = new Logger(SocialCommentsProcessor.name);

  constructor(
    @Inject(DB) private readonly db: Db,
    @InjectQueue(QUEUES.socialComments) private readonly queue: Queue,
  ) {
    super();
  }

  async onModuleInit() {
    await scheduleInProduction(this.queue, FETCH_POST_COMMENTS, { every: 15 * 60 * 1000 });
  }

  async process(job: Job<{ commentId?: string }>): Promise<void> {
    if (job.name === REPLY_POST_COMMENT) return this.reply(job.data.commentId!);
    await this.fetch();
    await this.suggest();
    await this.purge();
  }

  private async fetch(): Promise<void> {
    const recent = await this.db
      .select({ id: posts.id, igMediaId: posts.igMediaId, fbPostId: posts.fbPostId, profile: posts.profile })
      .from(posts)
      .where(and(eq(posts.status, 'published'), gte(posts.publishedAt, new Date(Date.now() - POST_COMMENT_DAYS * DAY_MS))));
    if (recent.length === 0) return;
    // Vores egne svar på Instagram er også kommentarer; de springes over.
    const ours = new Map<PostProfile, string>();
    for (const profile of PostProfileSchema.options) {
      try {
        ours.set(profile, await instagramUsername(profile));
      } catch {
        // Uden brugernavnet springes profilens Instagram over denne gang.
      }
    }
    let failed = 0;
    for (const post of recent) {
      const sources: [PostPlatform, string | null, () => Promise<MetaComment[]>][] = [
        ['instagram', ours.has(post.profile) ? post.igMediaId : null, () => instagramComments(post.igMediaId!)],
        ['facebook', post.fbPostId, () => facebookComments(post.fbPostId!, post.profile)],
      ];
      for (const [platform, metaId, load] of sources) {
        if (!metaId) continue;
        try {
          const comments = (await load()).filter((c) => c.body.trim() && c.author !== ours.get(post.profile));
          if (comments.length === 0) continue;
          await this.db
            .insert(postComments)
            .values(comments.map((c) => ({ ...c, postId: post.id, platform })))
            .onConflictDoNothing({ target: postComments.metaId });
        } catch (error) {
          // Ét opslag, Meta ikke vil give kommentarer for, stopper ikke resten.
          failed++;
          this.logger.error(`Comments for post ${post.id} on ${platform} failed: ${(error as Error).message}`);
        }
      }
    }
    if (failed > 0) this.logger.warn(`${failed} comment fetches failed`);
  }

  /** Forslag til nye kommentarer. Fejler kaldet, prøves de igen næste kvarter. */
  private async suggest(): Promise<void> {
    const waiting = await this.db
      .select({ id: postComments.id, body: postComments.body, profile: posts.profile, caption: posts.caption })
      .from(postComments)
      .innerJoin(posts, eq(posts.id, postComments.postId))
      .where(and(eq(postComments.status, 'open'), isNull(postComments.suggestion)))
      .limit(SUGGEST_BATCH);
    if (waiting.length === 0) return;
    try {
      const { output } = await parse(this.hooks(), 'comment_replies', RepliesSchema, {
        system: commentRepliesDaV1.system,
        haiku: true,
        effort: 'medium',
        maxTokens: 8000,
        client: marketingClaude,
        messages: [
          {
            role: 'user',
            content: commentRepliesDaV1.render({
              // Kun opslagets tekst og kommentaren, aldrig navnet på den, der skrev.
              comments: waiting
                .map(
                  (c) =>
                    `- id ${c.id} [${c.profile === 'da' ? 'dansk profil' : 'engelsk profil'}]\n` +
                    `  Opslaget: ${c.caption.replace(/\s+/g, ' ').slice(0, 300)}\n` +
                    `  Kommentaren: ${c.body.replace(/\s+/g, ' ').slice(0, 1000)}`,
                )
                .join('\n'),
            }),
          },
        ],
      });
      const known = new Set(waiting.map((c) => c.id));
      for (const { id, reply } of output.replies) {
        if (!known.has(id)) continue;
        await this.db
          .update(postComments)
          .set({ suggestion: reply.trim() })
          .where(and(eq(postComments.id, id), isNull(postComments.suggestion)));
      }
    } catch (error) {
      this.logger.error(`Comment suggestions failed: ${(error as Error).message}`);
    }
  }

  // Håndterede kommentarer (besvaret eller lagt væk) lever POST_COMMENT_KEEP_DAYS.
  private async purge(): Promise<void> {
    await this.db
      .delete(postComments)
      .where(
        and(
          inArray(postComments.status, ['replied', 'dismissed']),
          lt(postComments.handledAt, new Date(Date.now() - POST_COMMENT_KEEP_DAYS * DAY_MS)),
        ),
      );
  }

  private async reply(commentId: string): Promise<void> {
    const [comment] = await this.db
      .select({
        metaId: postComments.metaId,
        platform: postComments.platform,
        reply: postComments.reply,
        status: postComments.status,
        profile: posts.profile,
      })
      .from(postComments)
      .innerJoin(posts, eq(posts.id, postComments.postId))
      .where(eq(postComments.id, commentId));
    // Kun et svar, api'en har lagt i køen. Et job, der kører to gange, sender ikke to svar.
    if (!comment || comment.status !== 'sending' || !comment.reply) return;
    try {
      const replyMetaId =
        comment.platform === 'instagram'
          ? await replyInstagram(comment.metaId, comment.reply)
          : await replyFacebook(comment.metaId, comment.reply, comment.profile);
      await this.db
        .update(postComments)
        .set({ status: 'replied', replyMetaId, lastError: null, handledAt: new Date() })
        .where(eq(postComments.id, commentId));
    } catch (error) {
      const message = (error as Error).message;
      this.logger.error(`Reply to comment ${commentId} failed: ${message}`);
      await this.db.update(postComments).set({ status: 'failed', lastError: message }).where(eq(postComments.id, commentId));
    }
  }

  private hooks(): AiHooks {
    return marketingAiHooks(this.db);
  }
}
