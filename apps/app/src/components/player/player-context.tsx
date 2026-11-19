import { createContext, useContext, useRef, useState, type ReactNode, type RefObject } from 'react';

export type PlayerView = 'listen' | 'text';

interface Player {
  // Elementet, der spiller. Det ligger i layoutet, så lyden fortsætter mellem siderne.
  audio: RefObject<HTMLAudioElement | null>;
  // Afspilningen skal starte, så snart kapitlets lyd er hentet.
  wantPlay: RefObject<boolean>;
  bookId: string | null;
  chapterIndex: number;
  setChapterIndex: (index: number) => void;
  playing: boolean;
  rate: number;
  setRate: (rate: number) => void;
  /** Lydstyrken fra 0 til 1, og lyden tændes. Ændringen kommer som volumechange på elementet. */
  setVolume: (volume: number) => void;
  /** Slå lyden fra eller til igen (højttaleren ved lydstyrken). */
  toggleMute: () => void;
  open: boolean;
  setOpen: (open: boolean) => void;
  view: PlayerView;
  setView: (view: PlayerView) => void;
  /** Spil et kapitel i en bog og åbn afspilleren. Kaldes fra et klik, så browseren tillader lyden. */
  start: (bookId: string, chapterIndex: number, options?: { open?: boolean }) => void;
  /** Stop lyden og fjern afspilleren helt (krydset i afspilleren). */
  stop: () => void;
}

const PlayerContext = createContext<Player | null>(null);

// Afspilleren (docs/superpowers/plans/2026-11-15-bogafspiller.md, fase 2): én
// lydkilde i layoutet. Hvad der spilles, og om arket er åbent, står her.
// Lyden hentes og styres i ActivePlayer. Lyden fortsætter, når man forlader
// bogsiden; på mobil åbnes afspilleren så fra bundmenuen (DockPlayer).
export function PlayerProvider({ children }: { children: ReactNode }) {
  const audio = useRef<HTMLAudioElement>(null);
  const wantPlay = useRef(false);
  const removing = useRef<number | undefined>(undefined);
  const [bookId, setBookId] = useState<string | null>(null);
  const [chapterIndex, setChapterIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<PlayerView>('listen');

  function stop() {
    const element = audio.current;
    wantPlay.current = false;
    // Kilden bliver, så samme kapitel kan startes igen med det samme.
    element?.pause();
    setOpen(false);
    // Arket glider ned først; så forsvinder afspilleren.
    removing.current = window.setTimeout(() => setBookId(null), 450);
  }

  function setVolume(volume: number) {
    const element = audio.current;
    if (!element) return;
    element.muted = false;
    element.volume = volume;
  }

  function toggleMute() {
    const element = audio.current;
    if (!element) return;
    element.muted = !element.muted;
    // Står skyderen i bund, giver det ingen lyd at slå til; så skrues der op.
    if (!element.muted && element.volume === 0) element.volume = 0.5;
  }

  function start(id: string, index: number, { open: show = true } = {}) {
    // Startes en bog lige efter krydset, må den ventende fjernelse ikke ramme den.
    window.clearTimeout(removing.current);
    const element = audio.current;
    const same = id === bookId && index === chapterIndex;
    wantPlay.current = true;
    if (!same) {
      element?.pause();
      setBookId(id);
      setChapterIndex(index);
    }
    if (show) {
      setView('listen');
      setOpen(true);
    }
    // play() i selve klikket låser lyden op i Safari, også før kapitlets lyd er
    // hentet. Uden lyd endnu afvises kaldet, og ActivePlayer starter den senere.
    void element?.play().catch(() => undefined);
  }

  return (
    <PlayerContext.Provider
      value={{
        audio,
        wantPlay,
        bookId,
        chapterIndex,
        setChapterIndex,
        playing,
        rate,
        setRate,
        setVolume,
        toggleMute,
        open,
        setOpen,
        view,
        setView,
        start,
        stop,
      }}
    >
      {children}
      <audio
        ref={audio}
        preload="auto"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
    </PlayerContext.Provider>
  );
}

export function usePlayer(): Player {
  const player = useContext(PlayerContext);
  if (!player) throw new Error('usePlayer kræver PlayerProvider');
  return player;
}
