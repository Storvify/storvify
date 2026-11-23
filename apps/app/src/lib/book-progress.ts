import {
  answeredQuestions,
  bookFill,
  countWords,
  enoughForBook,
  TOPIC_QUESTIONS,
  topicMinutes,
  type Book,
  type BookAnswers,
  type BookStory,
} from '@storvify/shared';
import { mainCount } from './question';

type Topic = BookAnswers['topics'][number];

// Et svar med indhold: tekst, eller et lydsvar, der stadig skrives ned.
export function hasContent(answer: Topic['answers'][number]): boolean {
  return answer.text === null ? !answer.failed : answer.text.trim() !== '';
}

/**
 * Bogens tal ud fra svarene, ét sted, så "Overblik" og "Dine svar" altid viser
 * det samme: hvor fuld bogen er i procent (bookFill), om der er nok til en bog
 * (samme regel som api'en, enoughForBook), og hvor mange emner, spørgsmål, ord
 * og minutter der er fortalt. Et emne er fortalt, når der står noget i det, og
 * hvert emne har TOPIC_QUESTIONS spørgsmål. `story` er emnerne fra oversigten,
 * så antallet af hovedspørgsmål kendes.
 */
export function bookTotals(book: Book, topics: Topic[], story: BookStory['topics']) {
  const filled = topics.map((topic) => topic.answers.some(hasContent));
  const perTopic = topics.map((topic) => topicMinutes(topic.answers));
  const all = topics.flatMap((topic) => topic.answers);
  const spokenMs = all.reduce((sum, answer) => sum + (answer.durationMs ?? 0), 0);
  return {
    filled,
    told: filled.filter(Boolean).length,
    percent: Math.round(bookFill(book.templateId, perTopic, book.extraPages) * 100),
    enough: enoughForBook(
      book.templateId,
      perTopic.map((minutes, i) => ({ told: filled[i]!, minutes })),
      book.extraPages,
    ),
    questions: topics.reduce(
      (sum, topic) =>
        sum + answeredQuestions(topic.answers, mainCount(story.find((item) => item.key === topic.key))),
      0,
    ),
    questionsTotal: topics.length * TOPIC_QUESTIONS,
    words: all.reduce((sum, answer) => sum + countWords(answer.text ?? ''), 0),
    // Hele minutter, men mindst 1, når der er indtalt noget, så der ikke står
    // "0 min" ved siden af et svar, der er indtalt.
    minutes: spokenMs > 0 ? Math.max(1, Math.round(spokenMs / 60_000)) : 0,
  };
}
