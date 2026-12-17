import { useEffect, useRef } from 'react';
import { start, stop, toggle, usePlayer, type Track } from '../player';

/**
 * Et enkelt klip i afspilleren, som skærmen selv styrer. Det stopper, når
 * komponenten forsvinder. En bog, der spiller fra en anden skærm, røres ikke.
 * load får fresh, når url'en ikke virker længere.
 */
export function useClip({ id, title, artist, load }: { id: string; title: string; artist: string; load: (fresh: boolean) => Promise<Track> }) {
  const { source, playing, loading, error } = usePlayer();
  const mine = source?.kind === 'clip' && source.id === id;
  const current = useRef(mine);
  useEffect(() => {
    current.current = mine;
  }, [mine]);
  useEffect(
    () => () => {
      if (current.current) stop();
    },
    [],
  );

  return {
    /** Klippet er det, der ligger i afspilleren nu. */
    mine,
    playing: mine && playing,
    loading: mine && loading,
    error: mine && error,
    press: () => {
      if (mine) toggle();
      else
        start(
          { kind: 'clip', id, title: artist, chapters: [{ index: 0, title }], load: (_index, fresh) => load(fresh) },
          0,
        );
    },
  };
}
