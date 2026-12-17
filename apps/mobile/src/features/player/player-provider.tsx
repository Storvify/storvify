import { queryKeys, useApiClient } from '@storvify/api-client';
import type { Book, BookAudio } from '@storvify/shared';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { start, stop, URL_LIFETIME_MS } from './engine';
import { PlayerDock } from './player-dock';
import { PlayerSheet } from './player-sheet';
import { listeningPlace, saveListeningPlace } from './place';
import { usePlayer } from './use-player';

type PlayerSheetState = {
  /** Åbn afspilleren for det, der spilles. */
  openPlayer: () => void;
  /**
   * Spil en færdig bog og åbn afspilleren. Uden kapitel fortsætter den, hvor
   * man slap sidst, ellers fra begyndelsen.
   */
  playBook: (book: Book, audio: BookAudio, chapterIndex?: number) => void;
};

const PlayerContext = createContext<PlayerSheetState | null>(null);

/**
 * Afspilleren for hele appen: arket og mini-afspilleren over skærmene. Lyden
 * selv ligger i engine.ts. Ved log ud forsvinder den her, og lyden stopper.
 */
export function PlayerProvider({ children }: { children: ReactNode }) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const { source } = usePlayer();
  const [open, setOpen] = useState(false);

  useEffect(() => stop, []);

  async function playBook(book: Book, audio: BookAudio, chapterIndex?: number) {
    const chapters = audio.chapters.filter((chapter) => chapter.status === 'ready').sort((a, b) => a.index - b.index);
    const saved = await listeningPlace(book.id);
    const index = chapterIndex ?? saved?.chapterIndex;
    const chapter = chapters.find((item) => item.index === index) ?? chapters[0];
    if (!chapter) return;
    setOpen(true);
    start(
      {
        kind: 'book',
        id: book.id,
        title: book.title,
        chapters,
        load: (wanted, fresh) => {
          const chapterId = chapters.find((item) => item.index === wanted)!.chapterId;
          return queryClient.fetchQuery({
            queryKey: queryKeys.books.chapterTrack(book.id, chapterId),
            queryFn: () => api.books.chapterTrack(book.id, chapterId),
            staleTime: fresh ? 0 : URL_LIFETIME_MS,
          });
        },
        onPlace: (at, seconds) => saveListeningPlace(book.id, { chapterIndex: at, seconds }),
      },
      chapter.index,
      saved?.chapterIndex === chapter.index ? saved.seconds : 0,
    );
  }

  return (
    <PlayerContext.Provider
      value={{
        openPlayer: () => setOpen(true),
        playBook: (book, audio, chapterIndex) => void playBook(book, audio, chapterIndex),
      }}
    >
      {children}
      {source?.kind === 'book' ? (
        <>
          <PlayerDock title={source.title} onOpen={() => setOpen(true)} />
          {open ? <PlayerSheet bookId={source.id} onClose={() => setOpen(false)} /> : null}
        </>
      ) : null}
    </PlayerContext.Provider>
  );
}

export function usePlayerSheet(): PlayerSheetState {
  const player = useContext(PlayerContext);
  if (!player) throw new Error('usePlayerSheet kræver PlayerProvider');
  return player;
}
