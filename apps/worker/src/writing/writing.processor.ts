import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { bookChapters, bookOutlines, books, bookWritings, type Db } from '@storvify/db';
import { BANNED_PHRASES } from '@storvify/prompts';
import {
  BookTemplateIdSchema,
  QUEUES,
  writingWords,
  WriteBookJobSchema,
  type Paragraph,
} from '@storvify/shared';
import type { Job } from 'bullmq';
import { and, asc, eq, ne } from 'drizzle-orm';
import { loadAnswers, loadBook, loadFacts } from '../ai/book-context';
import { bookAiHooks, errorMessage, isFinalFailure } from '../ai/budget';
import { factCheck, polishChapter, readBook } from '../ai/review';
import {
  bookContext,
  BriefSchema,
  chapterCodeCheck,
  chapterWords,
  wordCount,
  writeBrief,
  writeChapter,
} from '../ai/steps';
import { BookEventsPublisher } from '../book-events/book-events.publisher';
import { DB } from '../db/db.module';
import { sendBookMail } from '../mail/book-mail';

/**
 * Skriver bogen (docs/BOOK_PIPELINE.md, fase 4-6): først en skrivebrief, så
 * kapitlerne efter hinanden, hvert med kodetjek, faktatjek, dommer og
 * rettelser (fase 5), og til sidst helhedslæsningen (fase 6). Trinene ligger
 * i ai/steps.ts og ai/review.ts. Stopper jobbet, fortsætter næste forsøg fra
 * det første manglende kapitel, og briefen laves ikke igen. Før købet
 * skrives kun kapitel 1; status står så stadig på writing, til webhooken
 * starter et nyt job, der skriver resten.
 */
@Processor(QUEUES.writing)
export class WritingProcessor extends WorkerHost {
  private readonly logger = new Logger(WritingProcessor.name);

  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly bookEvents: BookEventsPublisher,
  ) {
    super();
  }

  async process(job: Job): Promise<void> {
    const { bookId } = WriteBookJobSchema.parse(job.data);
    try {
      await this.write(bookId);
    } catch (err) {
      if (isFinalFailure(job, err)) {
        await this.db
          .update(bookWritings)
          .set({ status: 'failed', error: errorMessage(err) })
          .where(eq(bookWritings.bookId, bookId));
      }
      throw err;
    }
  }

  private async write(bookId: string): Promise<void> {
    const book = await loadBook(this.db, bookId);
    const [outline] = await this.db
      .select({ proposals: bookOutlines.proposals, chosen: bookOutlines.chosen })
      .from(bookOutlines)
      .where(eq(bookOutlines.bookId, bookId));
    const [writing] = await this.db
      .select({ brief: bookWritings.brief, status: bookWritings.status })
      .from(bookWritings)
      .where(eq(bookWritings.bookId, bookId));
    const proposal = outline?.chosen != null ? outline.proposals[outline.chosen] : undefined;
    // En skrevet bog skrives ikke igen, fx når betalingen kommer, mens den skrives.
    if (!book || !proposal || !writing || writing.status === 'written') return;

    const template = BookTemplateIdSchema.parse(book.template);
    const hooks = bookAiHooks(this.db, bookId);
    const answers = await loadAnswers(this.db, book, bookId);
    const facts = await loadFacts(this.db, bookId);
    const context = bookContext({
      locale: book.language,
      template,
      narrator: book.narrator,
      facts,
      answers,
    });

    let brief = BriefSchema.nullable().parse(writing.brief);
    if (!brief) {
      brief = await writeBrief(hooks, {
        locale: book.language,
        context,
        proposal,
        targetWords: writingWords(template, book.extraPages),
      });
      await this.db.update(bookWritings).set({ brief }).where(eq(bookWritings.bookId, bookId));
    }

    const done: { index: number; title: string; content: Paragraph[] }[] = await this.db
      .select({
        index: bookChapters.index,
        title: bookChapters.title,
        content: bookChapters.content,
      })
      .from(bookChapters)
      .where(eq(bookChapters.bookId, bookId))
      .orderBy(asc(bookChapters.index));

    const chapterInput = (index: number) => {
      const words = chapterWords(
        brief,
        index,
        writingWords(template, book.extraPages),
        proposal.chapters.length,
      );
      return {
        chapter: proposal.chapters[index]!,
        words,
        codeCheck: chapterCodeCheck({
          narrator: book.narrator,
          chapter: proposal.chapters[index]!,
          words,
          facts,
          answers,
          banned: BANNED_PHRASES[book.language],
        }),
      };
    };

    let promptVersion = '';
    for (const [index, chapter] of proposal.chapters.entries()) {
      if (done.some((c) => c.index === index)) continue;
      // Betalingsmuren (docs/DOMAIN.md): før købet skrives kun kapitel 1, som
      // er smagsprøven. Webhooken starter resten (BooksService.continueWriting).
      if (index > 0 && !(await this.paid(bookId))) {
        // promptVersion er kun sat, når denne kørsel skrev kapitel 1, så et nyt
        // forsøg ikke sender mailen igen.
        if (promptVersion) await sendBookMail(this.db, bookId, 'sample');
        this.logger.log(`Book ${bookId} waits for payment after chapter 1`);
        return;
      }
      const { words, codeCheck } = chapterInput(index);
      const written = await writeChapter(hooks, {
        locale: book.language,
        context,
        narrator: book.narrator,
        brief,
        index,
        chapter,
        words,
        previous: done,
        facts,
        answers,
        banned: BANNED_PHRASES[book.language],
      });
      // Fase 5b-d: faktatjek, dommer og rettelser af det, der fejler.
      const polished = await polishChapter(hooks, {
        locale: book.language,
        context,
        narrator: book.narrator,
        brief,
        title: chapter.title,
        paragraphs: written.paragraphs,
        codeCheck,
        facts,
        answers,
      });
      promptVersion = written.promptVersion;
      await this.db.insert(bookChapters).values({
        bookId,
        index,
        title: chapter.title,
        content: polished.paragraphs,
        issues: polished.issues,
        wordCount: wordCount(polished.paragraphs),
        promptVersion,
      });
      done.push({ index, title: chapter.title, content: polished.paragraphs });
      this.logger.log(
        `Wrote chapter ${index + 1} of book ${bookId} (${polished.issues.length} issues)`,
      );
    }

    // Fase 6: helhedslæsning. De ændrede afsnit tjekkes igen af 5a-b.
    // Kapitel 1 er låst: kunden har læst og hørt det før købet, så det, de
    // fik, er det, de køber. Brugerens egne ønsker i gennemlæsningen kan
    // stadig ændre det.
    const read = await readBook(hooks, {
      locale: book.language,
      context,
      chapters: done.map((c) => ({ ...c, locked: c.index === 0 })),
      facts,
    });
    for (const [i, content] of read.chapters.entries()) {
      const changed = content.filter((p) => read.changed.has(p.id));
      if (changed.length === 0) continue;
      const index = done[i]!.index;
      const [stored] = await this.db
        .select({ issues: bookChapters.issues })
        .from(bookChapters)
        .where(and(eq(bookChapters.bookId, bookId), eq(bookChapters.index, index)));
      // Kodetjekket køres forfra. Dommerens fund og faktatjekket af uændrede afsnit beholdes.
      const kept = (stored?.issues ?? []).filter(
        (issue) =>
          issue.kind === 'quality' ||
          (issue.kind === 'unsupported_claim' && !read.changed.has(issue.paragraphId ?? '')),
      );
      const issues = [
        ...chapterInput(index).codeCheck(content),
        ...kept,
        ...(await factCheck(hooks, {
          locale: book.language,
          narrator: book.narrator,
          paragraphs: changed,
          facts,
          answers,
        })),
      ];
      await this.db
        .update(bookChapters)
        .set({ content, issues, wordCount: wordCount(content) })
        .where(and(eq(bookChapters.bookId, bookId), eq(bookChapters.index, index)));
    }
    this.logger.log(`Read book ${bookId} as a whole (${read.changed.size} paragraphs changed)`);

    const finished = await this.db
      .update(bookWritings)
      .set({ status: 'written', error: null })
      .where(and(eq(bookWritings.bookId, bookId), ne(bookWritings.status, 'written')))
      .returning({ bookId: bookWritings.bookId });
    if (promptVersion) {
      await this.db.update(books).set({ promptVersion }).where(eq(books.id, bookId));
    }
    if (finished.length > 0) {
      // Åbne sider går straks videre til gennemlæsningen.
      await this.bookEvents.publish(bookId);
      await sendBookMail(this.db, bookId, 'written');
    }
  }

  private async paid(bookId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ paidAt: books.paidAt })
      .from(books)
      .where(eq(books.id, bookId));
    return row?.paidAt != null;
  }
}
