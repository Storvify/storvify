import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import {
  interviewMessages,
  interviewSessions,
  storyBibles,
  storyFacts,
  type Db,
} from '@storvify/db';
import {
  countWords,
  ExtractFactsJobSchema,
  QUEUES,
  tooFewFacts,
  unclearAnswers,
} from '@storvify/shared';
import type { Job } from 'bullmq';
import { eq, inArray } from 'drizzle-orm';
import { loadAnswers, loadBook } from '../ai/book-context';
import { bookAiHooks, isFinalFailure } from '../ai/budget';
import { checkReal } from '../ai/jev';
import { extractFacts } from '../ai/steps';
import { DB } from '../db/db.module';

/**
 * Udtrækker bogens story bible fra alle transskriberede svar og minder
 * (docs/BOOK_PIPELINE.md, fase 2). Selve trinnet er extractFacts i
 * ai/steps.ts; her hentes og gemmes. Kører jobbet igen, erstattes fakta, så
 * det er idempotent.
 *
 * Før og efter udtrækket tjekkes, om der er noget at skrive ud fra
 * (docs/BOOK_PIPELINE.md, "Volapyk-tjek"). Er der ikke det, går bogen tilbage
 * til fortælleren med de svar markeret, der skal ses på igen.
 */
@Processor(QUEUES.facts)
export class FactsProcessor extends WorkerHost {
  private readonly logger = new Logger(FactsProcessor.name);

  constructor(@Inject(DB) private readonly db: Db) {
    super();
  }

  async process(job: Job): Promise<void> {
    const { bookId } = ExtractFactsJobSchema.parse(job.data);
    try {
      await this.extract(bookId);
    } catch (err) {
      // Brugeren skal kunne se fejlen og starte igen.
      if (isFinalFailure(job, err)) {
        await this.db
          .update(storyBibles)
          .set({ status: 'failed', error: err instanceof Error ? err.message : String(err) })
          .where(eq(storyBibles.bookId, bookId));
      }
      throw err;
    }
  }

  private async extract(bookId: string): Promise<void> {
    const book = await loadBook(this.db, bookId);
    if (!book) return;
    const answers = await loadAnswers(this.db, book, bookId);
    const hooks = bookAiHooks(this.db, bookId);
    const sized = answers.map((answer) => ({ id: answer.id, words: countWords(answer.content) }));

    // Jev læser hvert svar, før Opus gør: fyldtekst og tilfældige ord giver
    // ingen bog, og fortælleren skal have det at vide nu, ikke efter kapitel 1.
    const real = await checkReal(hooks, { answers: answers.map((answer) => answer.content) });
    const unclear = unclearAnswers(sized.map((answer, i) => ({ ...answer, real: real[i]! })));
    if (unclear.length > 0) return this.sendBack(bookId, unclear);

    const { facts, promptVersion } = await extractFacts(hooks, {
      locale: book.language,
      narrator: book.narrator,
      answers,
    });
    // Nettet under Jev: næsten ingen fakta. De svar, der ikke gav et eneste
    // faktum, er dem, der skal ses på; gav alle ét, er det dem alle.
    const words = sized.reduce((sum, answer) => sum + answer.words, 0);
    if (tooFewFacts(facts.length, words)) {
      const used = new Set(facts.flatMap((fact) => fact.sourceMessageIds));
      const empty = answers.filter((answer) => !used.has(answer.id));
      return this.sendBack(bookId, (empty.length > 0 ? empty : answers).map((answer) => answer.id));
    }

    await this.db.transaction(async (tx) => {
      await tx.delete(storyFacts).where(eq(storyFacts.bookId, bookId));
      if (facts.length > 0) {
        await tx.insert(storyFacts).values(facts.map((fact) => ({ ...fact, bookId })));
      }
      await this.mark(tx, bookId, []);
      await tx
        .update(storyBibles)
        .set({ status: 'review', error: null, promptVersion })
        .where(eq(storyBibles.bookId, bookId));
    });
    this.logger.log(`Extracted ${facts.length} facts for book ${bookId}`);
  }

  // Uden story bible står bogen i interviewet igen, så svarene kan rettes, og
  // "Gør klar til bogen" kan trykkes igen, når der er fortalt nok.
  private async sendBack(bookId: string, unclear: string[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      await this.mark(tx, bookId, unclear);
      await tx.delete(storyBibles).where(eq(storyBibles.bookId, bookId));
    });
    this.logger.warn(`Book ${bookId} sent back: ${unclear.length} unclear answers`);
  }

  // Markeringerne fra sidste forsøg afløses af de nye.
  private async mark(
    tx: Parameters<Parameters<Db['transaction']>[0]>[0],
    bookId: string,
    unclear: string[],
  ): Promise<void> {
    const sessions = tx
      .select({ id: interviewSessions.id })
      .from(interviewSessions)
      .where(eq(interviewSessions.bookId, bookId));
    await tx
      .update(interviewMessages)
      .set({ unclearAt: null })
      .where(inArray(interviewMessages.sessionId, sessions));
    if (unclear.length > 0) {
      await tx
        .update(interviewMessages)
        .set({ unclearAt: new Date() })
        .where(inArray(interviewMessages.id, unclear));
    }
  }
}
