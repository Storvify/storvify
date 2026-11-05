import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { aiUsage, books, interviewMessages, interviewSessions, type Db } from '@storvify/db';
import { AUDIO_BUCKET, QUEUES, TranscribeAnswerJobSchema } from '@storvify/shared';
import { createClient } from '@supabase/supabase-js';
import type { Job } from 'bullmq';
import { and, eq, isNull } from 'drizzle-orm';
import { ENV } from 'varlock/env';
import { DB } from '../db/db.module';

const MODEL = 'scribe_v2';
// USD pr. time lyd (elevenlabs.io/pricing/api), til ai_usage.
const PRICE_PER_HOUR = 0.22;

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

    const form = new FormData();
    form.append('model_id', MODEL);
    // Bogens sprog, så korte svar ikke gættes som fx norsk.
    form.append('language_code', message.language);
    form.append('tag_audio_events', 'false');
    form.append('file', audio, message.audioPath.split('/').pop());
    const response = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
      method: 'POST',
      headers: { 'xi-api-key': ENV.ELEVENLABS_API_KEY },
      body: form,
    });
    if (!response.ok) {
      throw new Error(`Scribe failed with ${response.status}: ${await response.text()}`);
    }
    const { text } = (await response.json()) as { text: string };

    // Kun hvis content stadig er tom, så et job der kører to gange ikke
    // overskriver noget.
    const updated = await this.db
      .update(interviewMessages)
      .set({ content: text.trim() })
      .where(and(eq(interviewMessages.id, messageId), isNull(interviewMessages.content)))
      .returning({ id: interviewMessages.id });
    if (updated.length === 0) return;

    const hours = (message.audioDurationMs ?? 0) / 3_600_000;
    await this.db.insert(aiUsage).values({
      bookId: message.bookId,
      step: 'transcription',
      model: MODEL,
      inputTokens: 0,
      outputTokens: 0,
      cost: (hours * PRICE_PER_HOUR).toFixed(6),
    });
    this.logger.log(`Transcribed answer ${messageId}`);
  }
}
