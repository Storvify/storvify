import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger, type OnModuleInit } from '@nestjs/common';
import { interviewMessages, type Db } from '@storvify/db';
import { AUDIO_BUCKET, QUEUES, RAW_AUDIO_MAX_AGE_DAYS } from '@storvify/shared';
import { createClient } from '@supabase/supabase-js';
import type { Queue } from 'bullmq';
import { and, inArray, isNull, sql } from 'drizzle-orm';
import { ENV } from 'varlock/env';
import { DB } from '../db/db.module';

const DELETE_EXPIRED_AUDIO = 'delete-expired-audio';
// Storage sletter højst 1000 filer pr. kald; resten tages næste time.
const BATCH = 1000;

/**
 * Rå lyd må højst ligge i 7 dage efter upload, også hvis et job er fejlet
 * (docs/DOMAIN.md). Oprydningen kigger på filerne i bucket'en og ikke på
 * svarene, så den også tager filer, hvis række aldrig blev skrevet.
 */
@Processor(QUEUES.retention)
export class RetentionProcessor extends WorkerHost implements OnModuleInit {
  private readonly logger = new Logger(RetentionProcessor.name);
  private readonly audio = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage.from(AUDIO_BUCKET);

  constructor(
    @Inject(DB) private readonly db: Db,
    @InjectQueue(QUEUES.retention) private readonly queue: Queue,
  ) {
    super();
  }

  // Idempotent: samme id opdaterer planen i stedet for at lave en ny.
  async onModuleInit() {
    await this.queue.upsertJobScheduler(DELETE_EXPIRED_AUDIO, { every: 60 * 60 * 1000 });
  }

  async process(): Promise<void> {
    const expired = await this.db.execute<{ name: string }>(sql`
      select name from storage.objects
      where bucket_id = ${AUDIO_BUCKET}
        and created_at < now() - make_interval(days => ${RAW_AUDIO_MAX_AGE_DAYS})
      limit ${BATCH}
    `);
    const paths = expired.map((row) => row.name);
    if (paths.length === 0) return;

    const { error } = await this.audio.remove(paths);
    if (error) throw error;
    await this.db
      .update(interviewMessages)
      .set({ audioDeletedAt: new Date() })
      .where(
        and(inArray(interviewMessages.audioPath, paths), isNull(interviewMessages.audioDeletedAt)),
      );
    this.logger.log(
      `Deleted ${paths.length} raw audio files older than ${RAW_AUDIO_MAX_AGE_DAYS} days`,
    );
  }
}
