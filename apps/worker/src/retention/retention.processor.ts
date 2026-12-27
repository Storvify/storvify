import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger, type OnModuleInit } from '@nestjs/common';
import {
  audioTracks,
  books,
  chapterAudio,
  deleteExpiredBooks,
  deleteExpiredPayerRequests,
  deleteExpiredThreads,
  interviewMessages,
  profiles,
  settleHandovers,
  supportAttachments,
  voices,
  type Db,
} from '@storvify/db';
import {
  accountCutoff,
  AccountClosedJobSchema,
  AUDIO_BUCKET,
  AVATAR_BUCKET,
  BOOK_AUDIO_BUCKET,
  DELETED_BOOK_PURGE_DAYS,
  HandoverDeletedJobSchema,
  JOB_NAMES,
  PAYER_REQUEST_DAYS,
  QUEUES,
  RAW_AUDIO_MAX_AGE_DAYS,
  SUPPORT_ATTACHMENT_BUCKET,
  SUPPORT_THREAD_KEEP_MONTHS,
  VOICE_SAMPLE_BUCKET,
} from '@storvify/shared';
import type { Job, Queue } from 'bullmq';
import { and, inArray, isNotNull, isNull, lt, sql, type SQL } from 'drizzle-orm';
import { deleteVoice, listClones } from '../audio/elevenlabs';
import { DB } from '../db/db.module';
import { supabase } from '../supabase/supabase';
import { scheduleInProduction } from '../schedule';
import { mailClosedAccount, mailDeletedHandover, purgeClosedAccounts, remindClosedAccounts } from './account-retention';

const DELETE_EXPIRED_AUDIO = 'delete-expired-audio';
const PURGE_DELETED_BOOKS = 'purge-deleted-books';
const DELETE_EXPIRED_THREADS = 'delete-expired-support-threads';
const DELETE_EXPIRED_PAYER_REQUESTS = 'delete-expired-payer-requests';
const DELETE_ORPHAN_ATTACHMENTS = 'delete-orphan-support-attachments';
const DELETE_ORPHAN_CLONES = 'delete-orphan-clones';
const DELETE_ORPHAN_FILES = 'delete-orphan-files';
// Storage sletter højst 1000 filer pr. kald; resten tages næste time.
const BATCH = 1000;

/**
 * Rå lyd må højst ligge i 7 dage efter upload, også hvis et job er fejlet
 * (docs/DOMAIN.md). Oprydningen kigger på filerne i bucket'en og ikke på
 * svarene, så den også tager filer, hvis række aldrig blev skrevet.
 *
 * Slettede bøger slettes helt efter DELETED_BOOK_PURGE_DAYS, og lukkede konti
 * efter ACCOUNT_REOPEN_DAYS.
 */
@Processor(QUEUES.retention)
export class RetentionProcessor extends WorkerHost implements OnModuleInit {
  private readonly logger = new Logger(RetentionProcessor.name);
  private readonly storage = supabase.storage;
  private readonly audio = this.storage.from(AUDIO_BUCKET);

  constructor(
    @Inject(DB) private readonly db: Db,
    @InjectQueue(QUEUES.retention) private readonly queue: Queue,
    @InjectQueue(QUEUES.audio) private readonly audioQueue: Queue,
  ) {
    super();
  }

  // Idempotent: samme id opdaterer planen i stedet for at lave en ny.
  async onModuleInit() {
    await scheduleInProduction(this.queue, DELETE_EXPIRED_AUDIO, { every: 60 * 60 * 1000 });
    await scheduleInProduction(this.queue, PURGE_DELETED_BOOKS, { every: 24 * 60 * 60 * 1000 });
    await scheduleInProduction(this.queue, DELETE_EXPIRED_THREADS, { every: 24 * 60 * 60 * 1000 });
    await scheduleInProduction(this.queue, DELETE_EXPIRED_PAYER_REQUESTS, { every: 24 * 60 * 60 * 1000 });
    await scheduleInProduction(this.queue, DELETE_ORPHAN_ATTACHMENTS, { every: 60 * 60 * 1000 });
    await scheduleInProduction(this.queue, DELETE_ORPHAN_CLONES, { every: 60 * 60 * 1000 });
    await scheduleInProduction(this.queue, DELETE_ORPHAN_FILES, { every: 60 * 60 * 1000 });
  }

  async process(job: Job): Promise<void> {
    if (job.name === JOB_NAMES.accountClosed) {
      return mailClosedAccount(this.db, AccountClosedJobSchema.parse(job.data));
    }
    if (job.name === JOB_NAMES.handoverDeleted) {
      return mailDeletedHandover(this.db, HandoverDeletedJobSchema.parse(job.data));
    }
    if (job.name === PURGE_DELETED_BOOKS) {
      await remindClosedAccounts(this.db);
      // Før bøgerne: en bog, ingen vil overtage, slettes i samme kørsel.
      const { handedOver, deleted } = await settleHandovers(this.db, accountCutoff());
      if (handedOver + deleted > 0) this.logger.log(`Handed over ${handedOver} books, ${deleted} without a yes`);
      await this.purgeDeletedBooks();
      // Efter bøgerne: en konto kan ikke slettes, før dens bøger er væk.
      return purgeClosedAccounts(this.db);
    }
    if (job.name === DELETE_EXPIRED_THREADS) return this.deleteExpiredThreads();
    if (job.name === DELETE_EXPIRED_PAYER_REQUESTS) {
      return deleteExpiredPayerRequests(this.db, PAYER_REQUEST_DAYS);
    }
    if (job.name === DELETE_ORPHAN_ATTACHMENTS) return this.deleteOrphanAttachments();
    if (job.name === DELETE_ORPHAN_CLONES) return this.deleteOrphanClones();
    if (job.name === DELETE_ORPHAN_FILES) return this.deleteOrphanFiles();
    return this.deleteExpiredAudio();
  }

  // Svar, sessioner, opsætning, jobs og ai_usage følger med via cascade, men
  // betalte køb bevares. Den rå lyd er allerede væk efter 7 dage. Bogens lyd
  // (book-audio: teaserne og kapitlernes lyd) slettes først, fordi cascade kun
  // tager rækkerne.
  private async purgeDeletedBooks(): Promise<void> {
    const cutoff = new Date(Date.now() - DELETED_BOOK_PURGE_DAYS * 24 * 60 * 60 * 1000);
    const teasers = await this.db
      .select({ path: audioTracks.storagePath })
      .from(audioTracks)
      .innerJoin(books, sql`${books.id} = ${audioTracks.bookId}`)
      .where(and(lt(books.deletedAt, cutoff), isNotNull(audioTracks.storagePath)));
    const chapters = await this.db
      .select({ path: chapterAudio.storagePath })
      .from(chapterAudio)
      .innerJoin(books, sql`${books.id} = ${chapterAudio.bookId}`)
      .where(and(lt(books.deletedAt, cutoff), isNotNull(chapterAudio.storagePath)));
    const paths = [...teasers, ...chapters].flatMap((file) => (file.path ? [file.path] : []));
    if (paths.length > 0) {
      const { error } = await this.storage.from(BOOK_AUDIO_BUCKET).remove(paths);
      if (error) throw error;
    }
    const purged = await deleteExpiredBooks(this.db, cutoff);
    if (purged > 0) this.logger.log(`Purged ${purged} deleted books`);
  }

  // Tråde uden konto. Filerne tages af deleteOrphanAttachments, når rækkerne er væk.
  private async deleteExpiredThreads(): Promise<void> {
    const deleted = await deleteExpiredThreads(this.db, SUPPORT_THREAD_KEEP_MONTHS);
    if (deleted > 0) this.logger.log(`Deleted ${deleted} expired support threads`);
  }

  // Kloner lever kun i et lydjob (docs/DOMAIN.md, "Stemmen"). Et nedbrud kan
  // efterlade en; den slettes, når den er over en time gammel, og dens bog ikke
  // har et lydjob i gang (en hel bog kan tage længere end en time).
  private async deleteOrphanClones(): Promise<void> {
    const active = await this.audioQueue.getJobs(['active']);
    const busy = new Set(active.map((job) => (job.data as { bookId?: string }).bookId));
    const cutoff = Date.now() - 60 * 60 * 1000;
    for (const clone of await listClones()) {
      if (clone.createdAt > cutoff || busy.has(clone.bookId)) continue;
      if (await deleteVoice(clone.voiceId)) {
        this.logger.log(`Deleted orphan clone for book ${clone.bookId}`);
      } else {
        this.logger.error(`Could not delete orphan clone for book ${clone.bookId}`);
      }
    }
  }

  /**
   * Vedhæftninger i sager (docs/RETENTION.md). Rækker, hvis besked aldrig blev
   * sendt, slettes efter 24 timer. Filer uden række (cascade fra en slettet
   * tråd eller bruger, eller en upload, hvis række aldrig blev skrevet)
   * slettes, når de er over en time gamle.
   */
  private async deleteOrphanAttachments(): Promise<void> {
    await this.db
      .delete(supportAttachments)
      .where(
        and(
          isNull(supportAttachments.messageId),
          lt(supportAttachments.createdAt, sql`now() - interval '24 hours'`),
        ),
      );
    const orphans = await this.db.execute<{ name: string }>(sql`
      select o.name from storage.objects o
      where o.bucket_id = ${SUPPORT_ATTACHMENT_BUCKET}
        and o.created_at < now() - interval '1 hour'
        and not exists (select 1 from ${supportAttachments} a where a.storage_path = o.name)
      limit ${BATCH}
    `);
    const paths = orphans.map((row) => row.name);
    if (paths.length === 0) return;
    const { error } = await this.storage.from(SUPPORT_ATTACHMENT_BUCKET).remove(paths);
    if (error) throw error;
    this.logger.log(`Deleted ${paths.length} support attachments without a message`);
  }

  /**
   * Filer, som ingen række peger på længere (docs/RETENTION.md). Cascade tager
   * kun rækkerne, så en slettet bruger efterlader sin stemmeprøve og sit
   * profilbillede, og bøger, der forsvinder med brugeren, deres lyd. Rækken
   * skrives lige efter upload, så en fil over en time gammel uden række er
   * forældreløs.
   */
  private async deleteOrphanFiles(): Promise<void> {
    const buckets: { bucket: string; referenced: (name: SQL) => SQL }[] = [
      {
        bucket: VOICE_SAMPLE_BUCKET,
        referenced: (name) =>
          sql`exists (select 1 from ${voices} where ${voices.samplePath} = ${name})`,
      },
      {
        bucket: AVATAR_BUCKET,
        referenced: (name) =>
          sql`exists (select 1 from ${profiles} where ${profiles.avatarPath} = ${name})`,
      },
      {
        bucket: BOOK_AUDIO_BUCKET,
        referenced: (name) => sql`(
          exists (select 1 from ${audioTracks} where ${audioTracks.storagePath} = ${name})
          or exists (select 1 from ${chapterAudio} where ${chapterAudio.storagePath} = ${name})
        )`,
      },
    ];
    for (const { bucket, referenced } of buckets) {
      const orphans = await this.db.execute<{ name: string }>(sql`
        select o.name from storage.objects o
        where o.bucket_id = ${bucket}
          and o.created_at < now() - interval '1 hour'
          and not ${referenced(sql`o.name`)}
        limit ${BATCH}
      `);
      const paths = orphans.map((row) => row.name);
      if (paths.length === 0) continue;
      const { error } = await this.storage.from(bucket).remove(paths);
      if (error) throw error;
      this.logger.log(`Deleted ${paths.length} files without a row from ${bucket}`);
    }
  }

  private async deleteExpiredAudio(): Promise<void> {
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
