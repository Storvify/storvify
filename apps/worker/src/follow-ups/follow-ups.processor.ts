import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import {
  interviewMessages,
  interviewSessions,
  loadFollowUpThresholds,
  storyBibles,
  topicFollowUps,
  type Db,
} from '@storvify/db';
import {
  FollowUpJobSchema,
  minimumMinutes,
  passesFollowUpCheck,
  QUEUES,
} from '@storvify/shared';
import type { Job } from 'bullmq';
import { and, eq, isNotNull } from 'drizzle-orm';
import { loadAnswers, loadBook } from '../ai/book-context';
import { bookAiHooks } from '../ai/budget';
import { followUpQuestions } from '../ai/steps';
import { DB } from '../db/db.module';

/**
 * Skriver opfølgende spørgsmål til ét emne, når der er fortalt mere under det,
 * eller et svar er rettet eller slettet (docs/BOOK_PIPELINE.md, "Svarene"). Selve trinnet er followUpQuestions i
 * ai/steps.ts; her hentes og gemmes. Spørgsmålene er et tilbud: fejler jobbet,
 * viser interviewet emnets hovedspørgsmål, og næste svar lægger et nyt job.
 */
@Processor(QUEUES.followUps)
export class FollowUpsProcessor extends WorkerHost {
  private readonly logger = new Logger(FollowUpsProcessor.name);

  constructor(@Inject(DB) private readonly db: Db) {
    super();
  }

  async process(job: Job): Promise<void> {
    const { bookId, topicKey } = FollowUpJobSchema.parse(job.data);
    const book = await loadBook(this.db, bookId);
    // Bogen er væk, emnet er valgt fra, eller bogen har ingen emner (Fortæl frit).
    const topic = book?.topics.find((item) => item.key === topicKey);
    if (!book || !topic) return;
    // Fakta er startet, så interviewet er slut.
    const [bible] = await this.db
      .select({ bookId: storyBibles.bookId })
      .from(storyBibles)
      .where(eq(storyBibles.bookId, bookId));
    if (bible) return;

    const answers = await loadAnswers(this.db, book, bookId);
    const about = and(eq(topicFollowUps.bookId, bookId), eq(topicFollowUps.topicKey, topicKey));
    // Om brugerens egen periode og de åbne emner spørges først, når der er
    // fortalt nok til at spørge ud fra. Næste svar lægger et nyt job.
    // Tælles som ringen om "Færdig" i interviewet (minimumMinutes), så de
    // altid er enige om, hvornår der er fortalt nok.
    if (topic.followUpMinutes !== null) {
      const told = await this.db
        .select({ text: interviewMessages.content, durationMs: interviewMessages.audioDurationMs })
        .from(interviewMessages)
        .innerJoin(interviewSessions, eq(interviewSessions.id, interviewMessages.sessionId))
        .where(
          and(
            eq(interviewSessions.bookId, bookId),
            eq(interviewMessages.topicKey, topicKey),
            isNotNull(interviewMessages.content),
          ),
        );
      if (minimumMinutes(told) < topic.followUpMinutes) return;
    }
    if (!answers.some((a) => a.topic === topic.title && a.content.trim() !== '')) {
      // Emnets svar er slettet. De åbne spørgsmål byggede på dem, så de
      // lukkes, og interviewet viser emnets eget spørgsmål igen.
      await this.db
        .update(topicFollowUps)
        .set({ status: 'replaced' })
        .where(and(about, eq(topicFollowUps.status, 'open')));
      return;
    }
    const asked = await this.db
      .select({ text: topicFollowUps.text })
      .from(topicFollowUps)
      .where(about);
    const { checked, promptVersion } = await followUpQuestions(bookAiHooks(this.db, bookId), {
      locale: book.language,
      narrator: book.narrator,
      topic: topic.title,
      otherTopics: book.topics.filter((item) => item.key !== topicKey).map((item) => item.title),
      answers,
      // Emnets hovedspørgsmål tæller som stillet, så AI'en ikke spørger om
      // det, interviewet alligevel spørger om.
      asked: [...topic.questions, ...asked.map((question) => question.text)],
    });
    if (checked.length === 0) return;
    // Alle Haikus spørgsmål gemmes med Jevs tal (M9, #102). De, Jev sorterer
    // fra, får status filtered og vises aldrig, men admin kan se hvad og hvorfor.
    // Grænserne kan være rettet i admin (#104); ellers gælder kodens.
    const limits = await loadFollowUpThresholds(this.db);
    const passes = (question: (typeof checked)[number]) => passesFollowUpCheck(question, limits);
    const passed = checked.filter(passes).length;

    await this.db.transaction(async (tx) => {
      // De nye afløser de åbne i ét hug, så emnet aldrig står med to sæt. Kom
      // der intet igennem, bliver de åbne stående.
      if (passed > 0) {
        await tx
          .update(topicFollowUps)
          .set({ status: 'replaced' })
          .where(and(about, eq(topicFollowUps.status, 'open')));
      }
      await tx.insert(topicFollowUps).values(
        checked.map((question) => ({
          bookId,
          topicKey,
          kind: question.kind,
          text: question.text,
          prompts: question.prompts,
          status: passes(question) ? ('open' as const) : ('filtered' as const),
          promptVersion,
          told: question.told,
          assumes: question.assumes,
          hard: question.hard,
        })),
      );
    });
    this.logger.log(
      `Wrote ${passed} follow-up questions for book ${bookId} (${checked.length - passed} filtered)`,
    );
  }
}
