import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { followUps, questions, type Db } from '@storvify/db';
import type { CreateQuestion, Question, QuestionBank, UpdateQuestion } from '@storvify/shared';
import { asc, eq } from 'drizzle-orm';
import { DB } from '../db/db.module';

type QuestionRow = typeof questions.$inferSelect;

function toQuestion(row: QuestionRow): Question {
  return {
    id: row.id,
    text: row.text,
    locale: row.locale,
    category: row.category,
    type: row.type,
    narrator: row.narrator,
    archivedAt: row.archivedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

@Injectable()
export class QuestionsService {
  constructor(@Inject(DB) private readonly db: Db) {}

  // Hele banken på én gang. Den er nogle hundrede rækker, så admin filtrerer selv.
  async bank(): Promise<QuestionBank> {
    const [questionRows, followUpRows] = await Promise.all([
      this.db.select().from(questions).orderBy(asc(questions.createdAt), asc(questions.text)),
      this.db.select().from(followUps).orderBy(asc(followUps.step), asc(followUps.text)),
    ]);
    return {
      questions: questionRows.map(toQuestion),
      followUps: followUpRows.map((row) => ({
        id: row.id,
        text: row.text,
        locale: row.locale,
        step: row.step,
      })),
    };
  }

  async create(input: CreateQuestion): Promise<Question> {
    const [row] = await this.db.insert(questions).values(input).returning();
    return toQuestion(row!);
  }

  async update(id: string, { archived, ...input }: UpdateQuestion): Promise<Question> {
    const archivedAt = archived === undefined ? {} : { archivedAt: archived ? new Date() : null };
    const [row] = await this.db
      .update(questions)
      .set({ ...input, ...archivedAt })
      .where(eq(questions.id, id))
      .returning();
    if (!row) throw new NotFoundException();
    return toQuestion(row);
  }
}
