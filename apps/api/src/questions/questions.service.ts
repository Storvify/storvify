import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  adminActions,
  followUps,
  followUpTranslations,
  questions,
  questionTranslations,
  type Db,
} from '@storvify/db';
import { topicCatalog } from '@storvify/prompts';
import {
  type AdminAction,
  sameVariables,
  translationLocales,
  type CreateQuestion,
  type Locale,
  type Question,
  type QuestionBank,
  type TranslateMissingResult,
  type Translation,
  type TranslationUsage,
  type UpdateQuestion,
  type UpdateTranslation,
} from '@storvify/shared';
import { asc, eq, isNull } from 'drizzle-orm';
import { DB } from '../db/db.module';
import { TranslationService } from '../translation/translation.service';

type QuestionRow = typeof questions.$inferSelect;
type TranslationRow = {
  locale: Locale;
  text: string;
  status: Translation['status'];
  sourceText: string;
};

const toTranslation = (row: TranslationRow, source: string): Translation => ({
  locale: row.locale,
  text: row.text,
  status: row.status,
  stale: row.sourceText !== source,
});

function toQuestion(row: QuestionRow, translations: TranslationRow[]): Question {
  return {
    id: row.id,
    text: row.text,
    locale: row.locale,
    category: row.category,
    type: row.type,
    narrator: row.narrator,
    topicKey: row.topicKey,
    topicQuestion: row.topicQuestion,
    archivedAt: row.archivedAt?.toISOString() ?? null,
    translations: translations.map((t) => toTranslation(t, row.text)),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

// En kobling til et hovedspørgsmål skal pege på et emne og et spørgsmål, der
// findes i kataloget, og have begge dele eller ingen.
function checkTopic(input: { topicKey?: string | null; topicQuestion?: number | null }) {
  if (input.topicKey === undefined && input.topicQuestion === undefined) return;
  if ((input.topicKey ?? null) === null && (input.topicQuestion ?? null) === null) return;
  const topic = topicCatalog.find((t) => t.key === input.topicKey);
  const question = input.topicQuestion ?? -1;
  if (!topic || question < 0 || question >= (topic.questions?.length ?? 0)) {
    throw new BadRequestException({ message: 'unknown_topic_question' });
  }
}

// Upsert af en oversættelse. Et gennemlæst udkast overskrives kun, når nogen
// selv beder om det (retranslate eller en rettelse).
const upsertQuestionTranslation = (db: Db, values: typeof questionTranslations.$inferInsert) =>
  db
    .insert(questionTranslations)
    .values(values)
    .onConflictDoUpdate({
      target: [questionTranslations.questionId, questionTranslations.locale],
      set: { text: values.text, status: values.status, sourceText: values.sourceText },
    });

@Injectable()
export class QuestionsService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly translation: TranslationService,
  ) {}

  // Hele banken på én gang. Den er nogle hundrede rækker, så admin filtrerer selv.
  async bank(): Promise<QuestionBank> {
    const [questionRows, followUpRows, questionTexts, followUpTexts] = await Promise.all([
      this.db.select().from(questions).orderBy(asc(questions.createdAt), asc(questions.text)),
      this.db.select().from(followUps).orderBy(asc(followUps.step), asc(followUps.text)),
      this.db.select().from(questionTranslations).orderBy(asc(questionTranslations.locale)),
      this.db.select().from(followUpTranslations).orderBy(asc(followUpTranslations.locale)),
    ]);
    return {
      questions: questionRows.map((row) =>
        toQuestion(
          row,
          questionTexts.filter((t) => t.questionId === row.id),
        ),
      ),
      followUps: followUpRows.map((row) => ({
        id: row.id,
        text: row.text,
        locale: row.locale,
        step: row.step,
        translations: followUpTexts
          .filter((t) => t.followUpId === row.id)
          .map((t) => toTranslation(t, row.text)),
      })),
      topics: topicCatalog.map((topic) => ({
        key: topic.key,
        title: topic.title.da,
        // Den formulering, der passer til alle aldre, hvis der er en.
        questions: (topic.questions ?? []).map((q) =>
          Array.isArray(q) ? (q.find((o) => !o.stages) ?? q[0]!).text.da : q.da,
        ),
      })),
    };
  }

  private async get(id: string): Promise<Question> {
    const [row] = await this.db.select().from(questions).where(eq(questions.id, id));
    if (!row) throw new NotFoundException();
    const translations = await this.db
      .select()
      .from(questionTranslations)
      .where(eq(questionTranslations.questionId, id))
      .orderBy(asc(questionTranslations.locale));
    return toQuestion(row, translations);
  }

  // Nye og rettede spørgsmål oversættes med det samme. Fejler DeepL, gemmes
  // spørgsmålet alligevel, og oversættelsen mangler, til nogen prøver igen.
  private async translateQuestion(row: QuestionRow, keepReviewed: boolean) {
    const existing = await this.db
      .select()
      .from(questionTranslations)
      .where(eq(questionTranslations.questionId, row.id));
    for (const locale of translationLocales(row.locale)) {
      if (keepReviewed && existing.some((t) => t.locale === locale && t.status === 'reviewed')) {
        continue;
      }
      const [text] = await this.translation.translate([row.text], row.locale, locale);
      if (text) {
        await upsertQuestionTranslation(this.db, {
          questionId: row.id,
          locale,
          text,
          status: 'machine',
          sourceText: row.text,
        });
      }
    }
  }

  async create(staffId: string, input: CreateQuestion): Promise<Question> {
    checkTopic(input);
    const [row] = await this.db.insert(questions).values(input).returning();
    await this.log(staffId, 'question_created', row!.id);
    await this.translateQuestion(row!, true);
    return this.get(row!.id);
  }

  async update(id: string, staffId: string, { archived, ...input }: UpdateQuestion): Promise<Question> {
    const [before] = await this.db.select().from(questions).where(eq(questions.id, id));
    if (!before) throw new NotFoundException();
    checkTopic(input);
    const archivedAt = archived === undefined ? {} : { archivedAt: archived ? new Date() : null };
    const [row] = await this.db
      .update(questions)
      .set({ ...input, ...archivedAt })
      .where(eq(questions.id, id))
      .returning();
    if (Object.keys(input).length > 0) await this.log(staffId, 'question_updated', id);
    if (archived !== undefined) await this.log(staffId, archived ? 'question_archived' : 'question_restored', id);
    // Gennemlæste oversættelser bliver stående som forældede, så et menneske
    // kan tage stilling; maskinoversættelser laves bare om.
    if (row!.text !== before.text) await this.translateQuestion(row!, true);
    return this.get(id);
  }

  async retranslate(id: string, locale: Locale): Promise<Question> {
    const question = await this.get(id);
    if (locale === question.locale) throw new BadRequestException();
    const [text] = await this.translation.translate([question.text], question.locale, locale);
    if (!text) throw new BadRequestException({ message: 'translation_failed' });
    await upsertQuestionTranslation(this.db, {
      questionId: id,
      locale,
      text,
      status: 'machine',
      sourceText: question.text,
    });
    return this.get(id);
  }

  async updateTranslation(id: string, staffId: string, locale: Locale, { text }: UpdateTranslation) {
    const question = await this.get(id);
    if (locale === question.locale || !sameVariables(question.text, text)) {
      throw new BadRequestException({ message: 'variables_mismatch' });
    }
    await upsertQuestionTranslation(this.db, {
      questionId: id,
      locale,
      text,
      status: 'reviewed',
      sourceText: question.text,
    });
    await this.log(staffId, 'translation_edited', id);
    return this.get(id);
  }

  // Ændringer i spørgsmålsbanken står i admin-loggen. De rammer ingen kunde.
  private async log(staffId: string, action: AdminAction, questionId: string): Promise<void> {
    await this.db.insert(adminActions).values({ staffId, action, targetType: 'question', targetId: questionId });
  }

  /**
   * Oversætter alt, der mangler, og maskinoversættelser, hvis kilde er rettet.
   * Gennemlæste tekster røres ikke. Arkiverede spørgsmål springes over.
   */
  async translateMissing(): Promise<TranslateMissingResult> {
    let translated = 0;
    let failed = 0;
    const questionRows = await this.db.select().from(questions).where(isNull(questions.archivedAt));
    const followUpRows = await this.db.select().from(followUps);
    const questionTexts = await this.db.select().from(questionTranslations);
    const followUpTexts = await this.db.select().from(followUpTranslations);

    const needs = (
      existing: { locale: Locale; status: string; sourceText: string } | undefined,
      source: string,
    ) => !existing || (existing.status === 'machine' && existing.sourceText !== source);

    const locales = new Set(
      [...questionRows, ...followUpRows].flatMap((r) => translationLocales(r.locale)),
    );
    for (const locale of locales) {
      const todoQuestions = questionRows.filter(
        (row) =>
          row.locale !== locale &&
          needs(
            questionTexts.find((t) => t.questionId === row.id && t.locale === locale),
            row.text,
          ),
      );
      const todoFollowUps = followUpRows.filter(
        (row) =>
          row.locale !== locale &&
          needs(
            followUpTexts.find((t) => t.followUpId === row.id && t.locale === locale),
            row.text,
          ),
      );
      // Banken er på dansk i dag; grupperet efter kildesprog, hvis det ændrer sig.
      for (const from of new Set([...todoQuestions, ...todoFollowUps].map((r) => r.locale))) {
        const qs = todoQuestions.filter((r) => r.locale === from);
        const fs = todoFollowUps.filter((r) => r.locale === from);
        const texts = await this.translation.translate(
          [...qs.map((r) => r.text), ...fs.map((r) => r.text)],
          from,
          locale,
        );
        for (const [i, row] of qs.entries()) {
          const text = texts[i];
          if (!text) {
            failed++;
            continue;
          }
          await upsertQuestionTranslation(this.db, {
            questionId: row.id,
            locale,
            text,
            status: 'machine',
            sourceText: row.text,
          });
          translated++;
        }
        for (const [i, row] of fs.entries()) {
          const text = texts[qs.length + i];
          if (!text) {
            failed++;
            continue;
          }
          await this.db
            .insert(followUpTranslations)
            .values({ followUpId: row.id, locale, text, status: 'machine', sourceText: row.text })
            .onConflictDoUpdate({
              target: [followUpTranslations.followUpId, followUpTranslations.locale],
              set: { text, status: 'machine', sourceText: row.text },
            });
          translated++;
        }
      }
    }
    return { translated, failed };
  }

  usage(): Promise<TranslationUsage> {
    return this.translation.usage();
  }
}
