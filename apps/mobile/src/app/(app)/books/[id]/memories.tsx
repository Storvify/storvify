import { useBook, useBookMemories } from '@storvify/api-client';
import { bookPath } from '@storvify/shared';
import { Redirect, useLocalSearchParams, type Href } from 'expo-router';
import { Loading } from '../../../../components/ui/loading';
import { MemoriesScreen } from '../../../../features/memories/memories-screen';
import { useSession } from '../../../../lib/session';

// Fortæl frit (webbens pages/book/memories.tsx).
export default function Memories() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useSession();
  const { data: book, isPending, error } = useBook(id);
  const memories = useBookMemories(id);

  if (isPending || memories.isPending || !session) return <Loading />;
  if (error || memories.error) return <Redirect href="/" />;
  // En færdig bog viser ikke sin konstruktion igen.
  if (!book.flow.includes('memories') || book.setupStep || book.progress.stage === 'ready') {
    return <Redirect href={bookPath(id) as Href} />;
  }
  return <MemoriesScreen id={id} bookId={book.id} userId={session.user.id} data={memories.data} />;
}
