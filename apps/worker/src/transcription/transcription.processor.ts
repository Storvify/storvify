import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { aiUsage, books, interviewMessages, interviewSessions, type Db } from '@storvify/db';
import { AUDIO_BUCKET, QUEUES, TranscribeAnswerJobSchema } from '@storvify/shared';
import { createClient } from '@supabase/supabase-js';
import type { Job } from 'bullmq';
import { and, eq, isNull } from 'drizzle-orm';
import { ENV } from 'varlock/env';
import { DB } from '../db/db.module';
import { SCRIBE_MODEL, scribeCost, transcribe } from './scribe';

/**
 * Transskriberer ét lydsvar med ElevenLabs Scribe og gemmer teksten uændret i
 * content (docs/BOOK_PIPELINE.md, fase 1). Den rå lyd bliver liggende, til
 * stemmen er klonet, og 7-dages-oprydningen sletter den (docs/DOMAIN.md).
 */
@Processor(QUEUES.transcription)
export class TranscriptionProcessor extends WorkerHost {
  private readonly logger = new Logger(TranscriptionProcessor.name);
  private readonly audio = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage.from(AUDIO_BUCKET);

  constructor(@Inject(DB) private readonly db: Db) {
    super();
  }

  async process(job: Job): Promise<void> {
    const { messageId } = TranscribeAnswerJobSchema.parse(job.data);
    const [message] = await this.db
      .select({
        content: interviewMessages.content,
        audioPath: interviewMessages.audioPath,
        audioDurationMs: interviewMessages.audioDurationMs,
        audioDeletedAt: interviewMessages.audioDeletedAt,
        bookId: books.id,
        language: books.language,
      })
      .from(interviewMessages)
      .innerJoin(interviewSessions, eq(interviewSessions.id, interviewMessages.sessionId))
      .innerJoin(books, eq(books.id, interviewSessions.bookId))
      .where(eq(interviewMessages.id, messageId));

    // Slettet bog eller allerede transskriberet: intet at gøre.
    if (!message || message.content !== null) return;
    if (!message.audioPath || message.audioDeletedAt) {
      this.logger.warn(`Answer ${messageId} has no audio left to transcribe`);
      return;
    }

    const { data: audio, error } = await this.audio.download(message.audioPath);
    if (error) throw error;

    const text = await transcribe(audio, message.audioPath.split('/').pop()!, message.language);

    // Kun hvis content stadig er tom, så et job der kører to gange ikke
    // overskriver noget.
    const updated = await this.db
      .update(interviewMessages)
      .set({ content: text })
      .where(and(eq(interviewMessages.id, messageId), isNull(interviewMessages.content)))
      .returning({ id: interviewMessages.id });
    if (updated.length === 0) return;

    await this.db.insert(aiUsage).values({
      bookId: message.bookId,
      step: 'transcription',
      model: SCRIBE_MODEL,
      inputTokens: 0,
      outputTokens: 0,
      cost: scribeCost(message.audioDurationMs),
    });
    this.logger.log(`Transcribed answer ${messageId}`);
  }
}
