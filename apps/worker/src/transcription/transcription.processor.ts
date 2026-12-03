import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import {
  aiUsage,
  books,
  interviewMessages,
  interviewSessions,
  voices,
  type Db,
} from '@storvify/db';
import {
  AUDIO_BUCKET,
  FOLLOW_UP_JOB,
  QUEUES,
  TranscribeAnswerJobSchema,
  VOICE_SAMPLE_JOB,
  voiceSampleJobId,
  SCRIBE_MODEL,
  scribeCost,
  transcribe,
  type FollowUpJob,
  type VoiceSampleJob,
} from '@storvify/shared';
import { createClient } from '@supabase/supabase-js';
import type { Job, Queue } from 'bullmq';
import { and, eq, isNull } from 'drizzle-orm';
import { ENV } from 'varlock/env';
import { BookEventsPublisher } from '../book-events/book-events.publisher';
import { DB } from '../db/db.module';

/**
 * Transskriberer ét lydsvar med ElevenLabs Scribe og gemmer teksten uændret i
 * content (docs/BOOK_PIPELINE.md, fase 1). Har bogens skaber en stemmeprøve,
 * slettes den rå lyd straks. Har de samtykke uden en prøve, lægges udklippet
 * i køen. Ellers bliver lyden liggende til 7-dages-oprydningen, så et senere
 * ja kan bruge den (docs/DOMAIN.md, "Rå lyd").
 */
@Processor(QUEUES.transcription)
export class TranscriptionProcessor extends WorkerHost {
  private readonly logger = new Logger(TranscriptionProcessor.name);
  private readonly audio = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage.from(AUDIO_BUCKET);

  constructor(
    @Inject(DB) private readonly db: Db,
    @InjectQueue(QUEUES.voiceSample) private readonly voiceSample: Queue<VoiceSampleJob>,
    @InjectQueue(QUEUES.followUps) private readonly followUps: Queue<FollowUpJob>,
    private readonly bookEvents: BookEventsPublisher,
  ) {
    super();
  }

  async process(job: Job): Promise<void> {
    const { messageId } = TranscribeAnswerJobSchema.parse(job.data);
    const [message] = await this.db
      .select({
        content: interviewMessages.content,
        topicKey: interviewMessages.topicKey,
        audioPath: interviewMessages.audioPath,
        audioDurationMs: interviewMessages.audioDurationMs,
        audioDeletedAt: interviewMessages.audioDeletedAt,
        bookId: books.id,
        creatorId: books.creatorId,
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

    const text = await transcribe(
      ENV.ELEVENLABS_API_KEY,
      audio,
      message.audioPath.split('/').pop()!,
      message.language,
    );

    // Kun hvis content stadig er tom, så et job der kører to gange ikke
    // overskriver noget.
    const updated = await this.db
      .update(interviewMessages)
      .set({ content: text })
      .where(and(eq(interviewMessages.id, messageId), isNull(interviewMessages.content)))
      .returning({ id: interviewMessages.id });
    if (updated.length === 0) return;
    // Teksten tæller nu med i bogens procent, så overblikket må gerne vide det.
    await this.bookEvents.publish(message.bookId);

    await this.db.insert(aiUsage).values({
      bookId: message.bookId,
      step: 'transcription',
      model: SCRIBE_MODEL,
      inputTokens: 0,
      outputTokens: 0,
      cost: scribeCost(message.audioDurationMs),
    });
    this.logger.log(`Transcribed answer ${messageId}`);

    // Emnet har fået ny tekst: nye opfølgende spørgsmål. Et minde har intet
    // emne, og en tavs optagelse giver intet at spørge til.
    if (message.topicKey && text.trim() !== '') {
      await this.followUps.add(
        'write',
        { bookId: message.bookId, topicKey: message.topicKey },
        FOLLOW_UP_JOB,
      );
    }

    const [owner] = await this.db
      .select({ samplePath: voices.samplePath })
      .from(voices)
      .where(eq(voices.userId, message.creatorId));
    if (owner?.samplePath) {
      const { error: removeError } = await this.audio.remove([message.audioPath]);
      if (removeError) throw removeError;
      await this.db
        .update(interviewMessages)
        .set({ audioDeletedAt: new Date() })
        .where(eq(interviewMessages.id, messageId));
    } else if (owner) {
      // Jobbet tjekker selv, om der er lyd nok. Under interviewet ventes der
      // på hele prøven, så den ikke klippes af de første 30 sekunder.
      await this.voiceSample.add(
        'extract',
        { userId: message.creatorId, full: true },
        { ...VOICE_SAMPLE_JOB, jobId: voiceSampleJobId(message.creatorId) },
      );
    }
  }
}
