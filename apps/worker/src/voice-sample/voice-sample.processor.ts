import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { books, interviewMessages, interviewSessions, voices, type Db } from '@storvify/db';
import {
  AUDIO_BUCKET,
  checkVoiceLevels,
  pickSampleAnswers,
  QUEUES,
  VOICE_LEVEL_WINDOW_SECONDS,
  VOICE_SAMPLE_BUCKET,
  VOICE_SAMPLE_TARGET_SECONDS,
  VoiceSampleJobSchema,
} from '@storvify/shared';
import { createClient } from '@supabase/supabase-js';
import type { Job } from 'bullmq';
import { and, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import { ENV } from 'varlock/env';
import { DB } from '../db/db.module';
import { buildSample, measureLevels } from './ffmpeg';

/**
 * Klipper stemmeprøven ud af brugerens lydsvar (docs/DOMAIN.md, "Rå lyd"):
 * de længste svar fra alle brugerens bøger, højst 120 sekunder, til én mp3 i
 * voice-samples. Bagefter slettes den transskriberede rå lyd. Kun prøven går
 * senere til ElevenLabs, aldrig hele svar. Er stemmen for svag, eller er der
 * for meget støj (checkVoiceLevels), gemmes ingen prøve, og brugeren indtaler.
 */
@Processor(QUEUES.voiceSample)
export class VoiceSampleProcessor extends WorkerHost {
  private readonly logger = new Logger(VoiceSampleProcessor.name);
  private readonly storage = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage;

  constructor(@Inject(DB) private readonly db: Db) {
    super();
  }

  async process(job: Job): Promise<void> {
    const { userId, full } = VoiceSampleJobSchema.parse(job.data);
    const [voice] = await this.db
      .select({ samplePath: voices.samplePath, sampleIssue: voices.sampleIssue })
      .from(voices)
      .where(eq(voices.userId, userId));
    // Intet samtykke, prøven findes allerede, eller lyden er afvist: intet at klippe.
    if (!voice || voice.samplePath || voice.sampleIssue) return;

    const answers = await this.liveAudio(userId);
    // Under interviewet ventes der på hele prøven; den rå lyd slettes bagefter.
    const picked = pickSampleAnswers(answers, full ? VOICE_SAMPLE_TARGET_SECONDS : undefined);
    if (!picked) return;
    const chosen = answers.filter((answer) => picked.includes(answer.id));
    const durationMs = Math.min(
      chosen.reduce((sum, answer) => sum + answer.durationMs, 0),
      VOICE_SAMPLE_TARGET_SECONDS * 1000,
    );

    const dir = await mkdtemp(join(tmpdir(), 'voice-sample-'));
    const path = `${userId}/${randomUUID()}.mp3`;
    try {
      const inputs: string[] = [];
      for (const answer of chosen) {
        const { data, error } = await this.storage.from(AUDIO_BUCKET).download(answer.audioPath);
        if (error) throw error;
        const file = join(dir, `${answer.id}-${answer.audioPath.split('/').pop()}`);
        await writeFile(file, Buffer.from(await data.arrayBuffer()));
        inputs.push(file);
      }
      const issue = checkVoiceLevels(
        await measureLevels(inputs, VOICE_SAMPLE_TARGET_SECONDS, VOICE_LEVEL_WINDOW_SECONDS),
      );
      if (issue) {
        // Den rå lyd bliver liggende til 7-dages-oprydningen, som uden en prøve.
        await this.db
          .update(voices)
          .set({ sampleIssue: issue })
          .where(and(eq(voices.userId, userId), isNull(voices.samplePath)));
        this.logger.log(`Rejected the voice sample for user ${userId}: ${issue}`);
        return;
      }
      const output = join(dir, 'sample.mp3');
      await buildSample(inputs, output, VOICE_SAMPLE_TARGET_SECONDS);
      const { error } = await this.storage
        .from(VOICE_SAMPLE_BUCKET)
        .upload(path, await readFile(output), { contentType: 'audio/mpeg' });
      if (error) throw error;
    } finally {
      await rm(dir, { recursive: true, force: true });
    }

    // Kun hvis der stadig ingen prøve er: en guidet optagelse kan være nået først.
    // Fejler opdateringen, fjernes filen igen, så et nyt forsøg ikke efterlader en forældreløs prøve.
    let saved: { userId: string }[];
    try {
      saved = await this.db
        .update(voices)
        .set({ samplePath: path, sampleDurationMs: durationMs })
        .where(and(eq(voices.userId, userId), isNull(voices.samplePath)))
        .returning({ userId: voices.userId });
    } catch (err) {
      await this.storage.from(VOICE_SAMPLE_BUCKET).remove([path]);
      throw err;
    }
    if (saved.length === 0) {
      const { error } = await this.storage.from(VOICE_SAMPLE_BUCKET).remove([path]);
      if (error) this.logger.error(`Could not remove unused voice sample for user ${userId}`);
      return;
    }
    this.logger.log(`Cut a ${durationMs} ms voice sample for user ${userId}`);

    await this.deleteTranscribedAudio(answers);
  }

  // Lydsvar, der stadig ligger i Storage, fra alle brugerens bøger.
  // Samme regel som hasEnoughAudio i apps/api/src/voice/voice.service.ts – ret begge steder.
  private async liveAudio(userId: string) {
    const rows = await this.db
      .select({
        id: interviewMessages.id,
        audioPath: interviewMessages.audioPath,
        durationMs: interviewMessages.audioDurationMs,
        transcribed: sql<boolean>`${interviewMessages.content} is not null`,
      })
      .from(interviewMessages)
      .innerJoin(interviewSessions, eq(interviewSessions.id, interviewMessages.sessionId))
      .innerJoin(books, eq(books.id, interviewSessions.bookId))
      .where(
        and(
          eq(books.creatorId, userId),
          isNull(books.deletedAt),
          isNotNull(interviewMessages.audioPath),
          isNull(interviewMessages.audioDeletedAt),
        ),
      );
    return rows.flatMap((row) =>
      row.audioPath
        ? [{ id: row.id, audioPath: row.audioPath, durationMs: row.durationMs ?? 0, transcribed: row.transcribed }]
        : [],
    );
  }

  // Svar, der ikke er transskriberet endnu, bliver liggende; transskriptionen
  // sletter dem bagefter, fordi brugeren nu har en prøve.
  private async deleteTranscribedAudio(answers: { id: string; audioPath: string; transcribed: boolean }[]) {
    const done = answers.filter((answer) => answer.transcribed);
    if (done.length === 0) return;
    const { error } = await this.storage.from(AUDIO_BUCKET).remove(done.map((answer) => answer.audioPath));
    if (error) throw error;
    await this.db
      .update(interviewMessages)
      .set({ audioDeletedAt: new Date() })
      .where(inArray(interviewMessages.id, done.map((answer) => answer.id)));
  }
}
