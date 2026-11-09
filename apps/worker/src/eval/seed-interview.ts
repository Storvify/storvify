import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  bookAccess,
  bookSetupSteps,
  books,
  createDb,
  interviewMessages,
  interviewSessions,
} from '@storvify/db';
import { getLatestTemplate } from '@storvify/prompts';
import { BookTemplateIdSchema, type Locale } from '@storvify/shared';
import { z } from 'zod';

/**
 * Opretter en ny bog på en eksisterende konto med et færdigt interview, så
 * næste trin (fakta, disposition, skrivning) kan testes i appen. Skriver det
 * samme som api'en (POST /books og et skrevet svar pr. emne). Intet AI-kald og
 * intet job. Dev og prod deler database, så bogen ligger i prod.
 *
 *   pnpm -F @storvify/worker seed:interview <mail> [interview.json]
 *
 * Kontoen skal findes og have udfyldt velkomsten. Hver kørsel giver en ny bog.
 */

const InterviewSchema = z.object({
  template: BookTemplateIdSchema,
  answers: z.array(z.object({ topicKey: z.string(), content: z.string() })),
});

async function main() {
  const email = process.argv[2];
  if (!email) throw new Error('Usage: seed:interview <email> [interview.json]');
  const file = process.argv[3] ?? join(__dirname, 'interview-da.json');
  const interview = InterviewSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
  const template = getLatestTemplate(interview.template);
  const keys = new Set(template.chapters.map((c) => c.key));
  const unknown = interview.answers.filter((a) => !keys.has(a.topicKey));
  if (unknown.length) throw new Error(`Unknown topics: ${unknown.map((a) => a.topicKey)}`);

  const db = createDb(process.env.DATABASE_URL!);
  try {
    const [user] = await db.$client<{ id: string; locale: Locale; name: string | null }[]>`
      select u.id, p.locale, p.name from auth.users u
      left join public.profiles p on p.id = u.id
      where lower(u.email) = lower(${email})`;
    if (!user) throw new Error(`No account for ${email}; create it in the app first`);
    if (!user.name) throw new Error(`${email} has not finished the welcome yet`);
    const locale = user.locale;

    const bookId = await db.transaction(async (tx) => {
      const [book] = await tx
        .insert(books)
        .values({
          creatorId: user.id,
          title: template.name[locale],
          template: template.id,
          templateVersion: template.version,
          language: locale,
        })
        .returning({ id: books.id });
      await tx.insert(bookAccess).values({ bookId: book!.id, userId: user.id, role: 'creator' });
      await tx.insert(bookSetupSteps).values({
        bookId: book!.id,
        step: 'type',
        answers: { templateId: template.id },
        completedAt: new Date(),
      });
      const [session] = await tx
        .insert(interviewSessions)
        .values({ bookId: book!.id })
        .returning({ id: interviewSessions.id });
      await tx.insert(interviewMessages).values(
        interview.answers.map((a) => ({
          sessionId: session!.id,
          topicKey: a.topicKey,
          content: a.content,
        })),
      );
      return book!.id;
    });

    console.log(
      `Bog ${bookId} (${template.id}) med ${interview.answers.length} svar på ${email}.\n` +
        `Åbn /books/${bookId} i appen og tryk "Gør klar til bogen".`,
    );
  } finally {
    await db.$client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
