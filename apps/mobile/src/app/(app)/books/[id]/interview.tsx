import { useBook, useBookAnswers, useBookStory } from '@storvify/api-client';
import { bookPath, topicEnoughMinutes } from '@storvify/shared';
import { Redirect, useLocalSearchParams, type Href } from 'expo-router';
import { Loading } from '../../../../components/ui/loading';
import { InterviewScreen } from '../../../../features/interview/interview-screen';
import { useI18n } from '../../../../i18n/i18n';
import { useSession } from '../../../../lib/session';

// Interviewet (webbens pages/book/interview.tsx). Bogen, emnerne og svarene
// hentes her, så rækkefølgen i runde 2 kendes fra første visning.
export default function Interview() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { locale } = useI18n();
  const { session } = useSession();
  const { data: book, isPending, error } = useBook(id);
  const story = useBookStory(id, locale);
  const answers = useBookAnswers(id, locale);

  if (isPending || story.isPending || answers.isPending || !session) return <Loading />;
  if (error || story.error || answers.error) return <Redirect href="/" />;
  // Fortæl frit har ingen emner, og en færdig bog viser ikke sin konstruktion igen.
  if (book.setupStep || book.flow.includes('memories') || book.progress.stage === 'ready') {
    return <Redirect href={bookPath(id) as Href} />;
  }
  return (
    <InterviewScreen
      id={id}
      bookId={book.id}
      topicGoal={topicEnoughMinutes(book.templateId, story.data.topics.length, book.extraPages)}
      userId={session.user.id}
      topics={story.data.topics}
      answerTopics={answers.data.topics}
      answerCount={story.data.answerCount}
      enough={story.data.enough}
      shape={story.data.shape}
    />
  );
}
