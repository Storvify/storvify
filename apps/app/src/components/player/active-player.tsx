import { useBook, useBookAudio, useBookChapters, useChapterTrack } from '@storvify/api-client';
import { clock, spokenClock, currentSentence, readByText, sentenceStart, sentences, type BookCoverColor, type ChapterWord, type Sentence } from '@storvify/shared';
import { motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useI18n } from '../../i18n/i18n';
import { Spaced } from '../ui/spaced';
import { useImmersive } from '../../lib/immersive';
import {
  AudioLinesIcon,
  Back15Icon,
  ChevronDownIcon,
  ChevronUpIcon,
  Forward15Icon,
  HeadphonesIcon,
  ListIcon,
  PauseIcon,
  PlayIcon,
  SkipBackIcon,
  SkipForwardIcon,
  TextIcon,
  VolumeIcon,
  VolumeLowIcon,
  VolumeOffIcon,
} from '../icons';
import { SheetHandle, useDragToClose } from '../ui/drag-to-close';
import { useNavigate } from 'react-router';
import { usePlayer } from './player-context';
import { bookPath } from '../../lib/paths';

const RATES = [1, 1.25, 1.5, 0.75];
const SKIP = 15;

// Afspilleren, mens en bog er valgt: mini-playeren (mobil), afspillerbaren
// (desktop) og arket, der glider op (canvasset "Lydbogsafspiller").
export function ActivePlayer() {
  const { bookId } = usePlayer();
  return bookId ? <Loaded id={bookId} /> : null;
}

// Plads i bunden af siden, så mini-playeren ikke dækker det sidste indhold.
// På mobil står mini-playeren kun på bogsiden; andre steder ligger
// afspilleren i bundmenuen, som siden allerede giver plads til.
export function PlayerSpacer() {
  const { bookId } = usePlayer();
  const immersive = useImmersive();
  if (!bookId) return null;
  return <div aria-hidden className={`shrink-0 md:block md:h-24 ${immersive ? 'h-20' : 'hidden'}`} />;
}

/**
 * Afspilleren på mobil, når man har forladt bogsiden: en knap for sig selv
 * nederst til højre, ved siden af bundmenuen, så menuen ikke flytter sig. Den
 * skiller sig ud som en bordeaux pille, så man kan se, at en bog er i gang:
 * omslaget, bølger mens lyden spiller (afspil-ikon på pause) og en koral
 * linje for, hvor langt man er i kapitlet. Et tryk åbner afspilleren.
 */
export function DockPlayer() {
  const { bookId } = usePlayer();
  return bookId ? <DockButton bookId={bookId} /> : null;
}

function DockButton({ bookId }: { bookId: string }) {
  const { t } = useI18n();
  const player = usePlayer();
  const chapters = useBookChapters(bookId);
  const [percent, setPercent] = useState(0);
  const { audio } = player;

  // Fremskridtet følger lyden. timeupdate kommer et par gange i sekundet, det er nok her.
  useEffect(() => {
    const element = audio.current;
    if (!element) return;
    const update = () => setPercent(element.duration ? (element.currentTime / element.duration) * 100 : 0);
    update();
    element.addEventListener('timeupdate', update);
    element.addEventListener('loadedmetadata', update);
    return () => {
      element.removeEventListener('timeupdate', update);
      element.removeEventListener('loadedmetadata', update);
    };
  }, [audio]);

  const chapter = chapters.data?.chapters[player.chapterIndex];
  const title = chapter
    ? `${t('player.chapter', { current: player.chapterIndex + 1, total: chapters.data?.chapters.length ?? 0 })}, ${chapter.title}`
    : '';
  return (
    <button
      type="button"
      onClick={() => player.setOpen(true)}
      aria-label={t('player.open', { title })}
      className="fixed bottom-4 right-3 z-30 flex h-[52px] items-center justify-center sv-book overflow-hidden rounded-box bg-primary px-5 text-primary-content shadow-sm hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary dark:ring-1 dark:ring-base-content/10 dark:focus-visible:outline-primary-content md:hidden"
    >
      <SoundWave playing={player.playing} className="h-[22px]" />
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] bg-primary-content/20">
        <span className="block h-full bg-secondary" style={{ width: `${percent}%` }} />
      </span>
    </button>
  );
}

function Loaded({ id }: { id: string }) {
  const player = usePlayer();
  const { t, locale } = useI18n();
  const book = useBook(id);
  const text = useBookChapters(id);
  const audio = useBookAudio(id);
  const ready = useMemo(
    () =>
      (audio.data?.chapters ?? [])
        .filter((chapter) => chapter.status === 'ready')
        .sort((a, b) => a.index - b.index),
    [audio.data],
  );
  const current = ready.find((chapter) => chapter.index === player.chapterIndex) ?? null;
  const track = useChapterTrack(id, current?.chapterId ?? null);
  const chapterText = text.data?.chapters[player.chapterIndex];
  const lines = useMemo(() => (chapterText ? sentences(chapterText) : []), [chapterText]);
  const words = useMemo(() => track.data?.words ?? [], [track.data]);
  const [time, setTime] = useState(0);
  const resumeAt = useRef<number | null>(null);
  const element = player.audio;

  // Kapitlets lyd sættes i elementet, når den er hentet.
  const url = track.data?.url;
  useEffect(() => {
    const el = element.current;
    if (!el || !url || el.src === url) return;
    el.src = url;
    if (resumeAt.current === null) setTime(0);
  }, [element, url]);

  useEffect(() => {
    if (element.current) element.current.playbackRate = player.rate;
  }, [element, player.rate]);

  // Når lyden er klar: fortsæt fra samme tid (ny url) og spil, hvis brugeren har bedt om det.
  // Når kapitlet slutter, fortsætter det næste færdige kapitel.
  // Udløber den signerede url, hentes en ny, og afspilningen fortsætter.
  const { refetch } = track;
  const { setChapterIndex, chapterIndex, rate, wantPlay } = player;
  useEffect(() => {
    const el = element.current;
    if (!el) return;
    const onLoaded = () => {
      if (resumeAt.current !== null) {
        el.currentTime = resumeAt.current;
        resumeAt.current = null;
      }
      el.playbackRate = rate;
      if (wantPlay.current) void el.play().catch(() => undefined);
    };
    const onEnded = () => {
      const next = ready.find((chapter) => chapter.index > chapterIndex);
      wantPlay.current = Boolean(next);
      if (next) setChapterIndex(next.index);
    };
    const onError = () => {
      if (!el.getAttribute('src')) return;
      resumeAt.current = el.currentTime;
      void refetch();
    };
    el.addEventListener('loadedmetadata', onLoaded);
    el.addEventListener('ended', onEnded);
    el.addEventListener('error', onError);
    return () => {
      el.removeEventListener('loadedmetadata', onLoaded);
      el.removeEventListener('ended', onEnded);
      el.removeEventListener('error', onError);
    };
  }, [element, ready, chapterIndex, setChapterIndex, rate, wantPlay, refetch]);

  // Tiden følges pr. skærmbillede, mens lyden spiller.
  useEffect(() => {
    const el = element.current;
    if (!el) return;
    if (!player.playing) {
      setTime(el.currentTime);
      return;
    }
    let frame = requestAnimationFrame(function tick() {
      setTime(el.currentTime);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [element, player.playing]);

  if (!book.data || !chapterText || !audio.data) return null;

  const duration = (track.data?.durationMs ?? 0) / 1000;
  const sentence = currentSentence(lines, words, time);
  const previous = [...ready].reverse().find((chapter) => chapter.index < player.chapterIndex);
  const next = ready.find((chapter) => chapter.index > player.chapterIndex);

  const controls: Controls = {
    playing: player.playing,
    time,
    duration,
    toggle() {
      const el = element.current;
      if (!el) return;
      if (el.paused) {
        wantPlay.current = true;
        void el.play().catch(() => undefined);
      } else {
        wantPlay.current = false;
        el.pause();
      }
    },
    seek(seconds) {
      const el = element.current;
      if (!el) return;
      el.currentTime = Math.min(Math.max(0, seconds), duration || seconds);
      setTime(el.currentTime);
    },
    skip(seconds) {
      controls.seek((element.current?.currentTime ?? 0) + seconds);
    },
    previous: previous ? () => setChapterIndex(previous.index) : null,
    next: next ? () => setChapterIndex(next.index) : null,
    rate: player.rate,
    rateLabel: `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(player.rate)}×`,
    cycleRate() {
      player.setRate(RATES[(RATES.indexOf(player.rate) + 1) % RATES.length]!);
    },
  };

  const info: Info = {
    cover: book.data.coverColor,
    bookTitle: book.data.title,
    chapterTitle: chapterText.title,
    chapterLabel: t('player.chapter', {
      current: player.chapterIndex + 1,
      total: text.data?.chapters.length ?? 0,
    }),
    voice: readByText(audio.data.voice, book.data, t),
    line: lines[sentence]?.text ?? '',
  };

  return (
    <>
      <MiniPlayer controls={controls} info={info} onOpen={() => player.setOpen(true)} />
      <Sheet
        controls={controls}
        info={info}
        lines={lines}
        sentence={sentence}
        words={words}
        onJump={(line) => {
          const start = sentenceStart(line, words);
          if (start !== null) controls.seek(start);
        }}
      />
    </>
  );
}

interface Controls {
  playing: boolean;
  time: number;
  duration: number;
  toggle: () => void;
  seek: (seconds: number) => void;
  skip: (seconds: number) => void;
  previous: (() => void) | null;
  next: (() => void) | null;
  rate: number;
  rateLabel: string;
  cycleRate: () => void;
}

interface Info {
  cover: BookCoverColor;
  bookTitle: string;
  chapterTitle: string;
  chapterLabel: string;
  voice: string;
  line: string;
}

const ROUND =
  'flex shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-content';

function PlayButton({ controls, className }: { controls: Controls; className: string }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={controls.toggle}
      aria-label={t(controls.playing ? 'player.pause' : 'player.play')}
      className={`${ROUND} bg-primary-content text-primary hover:bg-primary-content/85 ${className}`}
    >
      {controls.playing ? <PauseIcon className="size-[42%]" /> : <PlayIcon className="ml-[6%] size-[42%]" />}
    </button>
  );
}

function IconButton({
  label,
  onClick,
  children,
  className = 'size-12',
}: {
  label: string;
  onClick: (() => void) | null;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick ?? undefined}
      disabled={!onClick}
      aria-label={label}
      className={`${ROUND} text-primary-content hover:bg-primary-content/10 disabled:opacity-40 ${className}`}
    >
      {children}
    </button>
  );
}

function RateButton({ controls }: { controls: Controls }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={controls.cycleRate}
      aria-label={t('player.speed', { rate: controls.rateLabel })}
      className="h-9 shrink-0 rounded-selector bg-primary-content/10 px-3.5 text-sm font-bold tabular-nums hover:bg-primary-content/20"
    >
      {controls.rateLabel}
    </button>
  );
}

// iOS (Safari og appen) lader ikke siden styre lydstyrken: værdien kan ikke
// sættes og læses altid som 1. Der bruger man telefonens knapper, så
// lydstyrkeknappen vises ikke.
const canSetVolume = (() => {
  if (typeof Audio === 'undefined') return false;
  const probe = new Audio();
  probe.volume = 0.5;
  return probe.volume === 0.5;
})();

// Lydstyrken: højttaleren og en skyder, der altid står fremme. Et tryk på
// højttaleren slår lyden fra og til igen, som i Spotify. Trækkes skyderen,
// tændes lyden igen.
function VolumeButton() {
  const { t } = useI18n();
  const player = usePlayer();
  const { audio } = player;
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);

  // Elementet er fælles for afspillerbaren og arket, så de følger hinanden.
  useEffect(() => {
    const element = audio.current;
    if (!element) return;
    const update = () => {
      setVolume(element.volume);
      setMuted(element.muted);
    };
    update();
    element.addEventListener('volumechange', update);
    return () => element.removeEventListener('volumechange', update);
  }, [audio]);

  if (!canSetVolume) return null;
  const level = muted ? 0 : volume;
  const Icon = level === 0 ? VolumeOffIcon : level < 0.5 ? VolumeLowIcon : VolumeIcon;
  return (
    <div className="flex h-9 shrink-0 items-center">
      <button
        type="button"
        onClick={player.toggleMute}
        aria-label={t(muted ? 'player.unmute' : 'player.mute')}
        aria-pressed={muted}
        className="flex h-full w-[34px] items-center justify-center rounded-selector hover:bg-primary-content/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-content"
      >
        <Icon className="size-[18px]" />
      </button>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={level}
        onChange={(event) => player.setVolume(Number(event.currentTarget.value))}
        aria-label={t('player.volume')}
        aria-valuetext={`${Math.round(level * 100)} %`}
        className="sv-seek ml-1 mr-3 w-24 shrink-0"
        style={{ '--progress': `${level * 100}%` } as CSSProperties}
      />
    </div>
  );
}

// Tidslinjen. inline: tiderne på hver side af linjen på én række (afspillerbaren).
function Progress({ controls, inline = false }: { controls: Controls; inline?: boolean }) {
  const { t } = useI18n();
  const elapsed = clock(controls.time);
  const left = `-${clock(Math.max(0, controls.duration - controls.time))}`;
  return (
    <div className={inline ? 'flex items-center gap-3 text-[13px] tabular-nums text-primary-content/80' : 'flex flex-col gap-1.5'}>
      {inline && <span className="w-10 text-right">{elapsed}</span>}
      <input
        type="range"
        min={0}
        max={controls.duration || 1}
        step={0.1}
        value={Math.min(controls.time, controls.duration || 1)}
        onChange={(event) => controls.seek(Number(event.currentTarget.value))}
        aria-label={t('player.progress')}
        aria-valuetext={t('player.progressValue', {
          elapsed: spokenClock(controls.time, t),
          total: spokenClock(controls.duration, t),
        })}
        className="sv-seek w-full min-w-0 flex-1"
        style={{ '--progress': `${controls.duration ? Math.min(100, (controls.time / controls.duration) * 100) : 0}%` } as CSSProperties}
      />
      {inline ? (
        <span className="w-10">{left}</span>
      ) : (
        <div className="flex justify-between text-[13px] tabular-nums text-primary-content/80">
          <span>{elapsed}</span>
          <span>{left}</span>
        </div>
      )}
    </div>
  );
}

// Betjeningen: −15, forrige kapitel, afspil, næste kapitel, +15.
function Transport({ controls, compact = false }: { controls: Controls; compact?: boolean }) {
  const { t } = useI18n();
  const icon = compact ? 'size-6' : 'size-7';
  return (
    <div className="flex items-center justify-between">
      <IconButton label={t('player.back', { seconds: SKIP })} onClick={() => controls.skip(-SKIP)}>
        <Back15Icon className={icon} />
      </IconButton>
      {!compact && (
        <IconButton label={t('player.previous')} onClick={controls.previous}>
          <SkipBackIcon className={icon} />
        </IconButton>
      )}
      <PlayButton controls={controls} className={compact ? 'size-[60px]' : 'size-[72px]'} />
      {!compact && (
        <IconButton label={t('player.next')} onClick={controls.next}>
          <SkipForwardIcon className={icon} />
        </IconButton>
      )}
      <IconButton label={t('player.forward', { seconds: SKIP })} onClick={() => controls.skip(SKIP)}>
        <Forward15Icon className={icon} />
      </IconButton>
    </div>
  );
}

/**
 * Lydbølgen, der viser, at en bog er i gang: fem streger i tekstfarven, der
 * rejser sig og falder roligt efter hinanden fra venstre. På pause halvt så
 * hurtigt og dæmpet (docs/STYLEGUIDE.md, "Afspilleren").
 */
export function SoundWave({ playing, className }: { playing: boolean; className: string }) {
  const duration = playing ? 1.8 : 3.6;
  return (
    <span aria-hidden className={`flex items-center gap-[3px] ${playing ? '' : 'opacity-60'} ${className}`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <span
          key={i}
          className="sv-wave h-full w-[3px] rounded-full bg-current"
          style={{ animationDuration: `${duration}s`, animationDelay: `${-duration * ((5 - i) / 5)}s` }}
        />
      ))}
    </span>
  );
}

// Bogens egen farve. Den tynde kant skiller et bordeaux omslag fra afspilleren, som er bordeaux i lys.
const coverClass = (cover: BookCoverColor) => `sv-cover-${cover} ring-1 ring-primary-content/20`;

// Det lille omslag i mini-playeren og afspillerbaren.
function Thumb({ cover, className }: { cover: BookCoverColor; className: string }) {
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center gap-1 ${coverClass(cover)} ${className}`}>
      <span className="size-1.5 rounded-full bg-(--sv-dot-1)" />
      <span className="size-1.5 rounded-full bg-(--sv-dot-2)" />
    </span>
  );
}

// Mobil: bjælken nederst på bogsiden (andre steder: DockPlayer i bundmenuen).
// Desktop: afspillerbaren i bunden på alle sider.
function MiniPlayer({ controls, info, onOpen }: { controls: Controls; info: Info; onOpen: () => void }) {
  const { t } = useI18n();
  const immersive = useImmersive();
  const percent = controls.duration ? Math.min(100, (controls.time / controls.duration) * 100) : 0;
  const title = `${info.chapterLabel}, ${info.chapterTitle}`;
  return (
    <div className={`fixed inset-x-2 bottom-[calc(env(safe-area-inset-bottom)+12px)] z-40 h-[68px] md:flex ${immersive ? 'flex' : 'hidden'} items-center gap-2 sv-book overflow-hidden rounded-[20px] bg-primary pl-2.5 pr-2 text-primary-content dark:ring-1 dark:ring-base-content/10 md:inset-x-0 md:bottom-0 md:h-24 md:gap-6 md:rounded-none md:px-6`}>
      <button
        type="button"
        onClick={onOpen}
        aria-label={t('player.open', { title })}
        className="flex h-full min-w-0 flex-1 items-center gap-3 text-left md:flex-[1_1_260px] md:gap-3.5"
      >
        <Thumb cover={info.cover} className="size-11 rounded-[10px] md:size-14 md:rounded-xl" />
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-15 font-bold md:text-base">{info.chapterTitle}</span>
          <span className="truncate text-[13px] text-primary-content/80 md:text-sm">{info.line || info.bookTitle}</span>
        </span>
      </button>

      {/* Mobil: kun afspil. */}
      <PlayButton controls={controls} className="size-11 md:hidden" />
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] md:hidden">
        <span className="block h-full bg-secondary" style={{ width: `${percent}%` }} />
      </span>

      {/* Desktop: betjening og tidslinje i midten, hastighed og åbn til højre. */}
      <div className="hidden min-w-0 flex-[2_1_420px] flex-col items-center gap-1.5 md:flex">
        <div className="flex items-center gap-4">
          <IconButton label={t('player.back', { seconds: SKIP })} onClick={() => controls.skip(-SKIP)} className="size-10">
            <Back15Icon className="size-[22px]" />
          </IconButton>
          <PlayButton controls={controls} className="size-11" />
          <IconButton label={t('player.forward', { seconds: SKIP })} onClick={() => controls.skip(SKIP)} className="size-10">
            <Forward15Icon className="size-[22px]" />
          </IconButton>
        </div>
        <div className="w-full max-w-[600px]">
          <Progress controls={controls} inline />
        </div>
      </div>
      <div className="hidden flex-[1_1_260px] items-center justify-end gap-2 md:flex">
        <VolumeButton />
        <RateButton controls={controls} />
        <IconButton label={t('player.open', { title })} onClick={onOpen} className="size-11">
          <ChevronUpIcon className="size-6" />
        </IconButton>
      </div>
    </div>
  );
}

function Sheet({
  controls,
  info,
  lines,
  sentence,
  words,
  onJump,
}: {
  controls: Controls;
  info: Info;
  lines: Sentence[];
  sentence: number;
  words: ChapterWord[];
  onJump: (line: Sentence) => void;
}) {
  const { t } = useI18n();
  const { open, setOpen, view, setView, stop, bookId } = usePlayer();
  const navigate = useNavigate();
  // Lukker arket og går til kapitellisten på bogsiden (bogsiden ruller selv derned).
  const toChapters = () => {
    setOpen(false);
    navigate(`${bookPath(bookId ?? '', 'read')}#kapitler`);
  };
  const closeRef = useRef<HTMLButtonElement>(null);
  // Træk ned hvor som helst i arket for at lukke (mobil), undtagen i teksten,
  // der ruller, og på tidslinjen. Samme regel som de andre ark.
  const drag = useDragToClose(() => setOpen(false), { query: '(max-width: 767px)', anywhere: true });

  // Som en dialog: fokus ind ved åbning og tilbage ved lukning, Escape lukker,
  // og siden bagved ruller ikke.
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      // Uden en knap, der åbnede arket, må fokus ikke blive i det lukkede ark.
      if (before && before !== document.body) before.focus();
      else (document.activeElement as HTMLElement | null)?.blur();
    };
  }, [open, setOpen]);

  const tab = (active: boolean) =>
    `relative flex h-9 items-center justify-center gap-1.5 rounded-selector px-5 text-15 font-bold motion-safe:transition-colors motion-safe:duration-200 ${
      active ? 'text-primary' : 'text-primary-content/80 hover:bg-primary-content/10'
    }`;

  return (
    // Åbning og lukning glider med CSS (translate). Trækket flytter arket med
    // motion (transform), så de to ikke kæmper om samme egenskab.
    <motion.div
      {...drag.sheet}
      role="dialog"
      aria-modal="true"
      aria-label={t('player.title')}
      inert={!open}
      className={`sv-book fixed inset-0 z-50 flex flex-col bg-primary pt-[env(safe-area-inset-top)] text-primary-content ease-[cubic-bezier(0.32,0.72,0,1)] motion-safe:transition-[translate] motion-safe:duration-[420ms] motion-reduce:transition-opacity motion-reduce:duration-200 ${
        open ? 'translate-y-0 motion-reduce:opacity-100' : 'translate-y-full motion-reduce:translate-y-0 motion-reduce:opacity-0'
      }`}
    >
      <div className="flex justify-center pt-2 md:hidden">
        <SheetHandle className="bg-primary-content/35" />
      </div>
      <div className="mx-auto grid w-full max-w-[1440px] grid-cols-[1fr_auto_1fr] items-center px-2 py-1 md:px-6 md:py-5 lg:px-12 xl:px-24">
        <button
          ref={closeRef}
          type="button"
          onClick={() => setOpen(false)}
          aria-label={t('player.close')}
          className={`${ROUND} size-11 justify-self-start hover:bg-primary-content/10 md:h-11 md:w-auto md:gap-1.5 md:rounded-field md:bg-primary-content/10 md:pl-2 md:pr-4`}
        >
          <ChevronDownIcon className="size-[26px] md:size-[22px]" />
          <span className="hidden text-15 font-medium md:inline">{t('player.closeShort')}</span>
        </button>
        <div className="flex min-w-0 flex-col items-center px-2 text-center">
          <span className="sv-eyebrow text-primary-content/80 md:hidden">{t('player.playingFrom')}</span>
          <span className="truncate text-15 font-bold md:font-medium md:uppercase md:tracking-[0.12em] md:text-primary-content/80">
            {info.bookTitle}
          </span>
        </div>
        <button
          type="button"
          onClick={stop}
          aria-label={t('player.stop')}
          className="h-11 shrink-0 justify-self-end rounded-field bg-primary-content/10 px-4 text-15 font-medium hover:bg-primary-content/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-content"
        >
          {t('player.end')}
        </button>
      </div>

      <div role="tablist" aria-label={t('player.views')} className="flex justify-center pb-2 pt-1 md:hidden">
        {/* Fanerne er lige brede, så markeringen kan glide mellem dem. */}
        <div className="relative grid grid-cols-2 gap-1 rounded-field bg-primary-content/10 p-1">
          <span
            aria-hidden
            className={`absolute inset-y-1 left-1 w-[calc(50%-6px)] rounded-selector bg-primary-content motion-safe:transition-[translate] motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] ${
              view === 'text' ? 'translate-x-[calc(100%+4px)]' : ''
            }`}
          />
          <button type="button" role="tab" aria-selected={view === 'listen'} onClick={() => setView('listen')} className={tab(view === 'listen')}>
            <HeadphonesIcon className="size-[18px]" />
            {t('player.listen')}
          </button>
          <button type="button" role="tab" aria-selected={view === 'text'} onClick={() => setView('text')} className={tab(view === 'text')}>
            <TextIcon className="size-[18px]" />
            {t('player.text')}
          </button>
        </div>
      </div>

      <div className="mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col md:grid md:grid-cols-[minmax(0,380px)_minmax(0,1fr)] md:items-center md:gap-20 md:px-6 md:pb-12 lg:px-12 xl:px-24">
        {/* Lyt: omslag, titel, tidslinje og betjening. På desktop altid til venstre. */}
        <section
          aria-label={t('player.listen')}
          className={`min-h-0 flex-1 touch-none flex-col justify-center gap-6 overflow-y-auto px-6 pb-10 pt-2 md:flex md:touch-auto md:justify-start md:overflow-visible md:p-0 ${view === 'listen' ? 'flex' : 'hidden'}`}
        >
          <div className={`flex aspect-square w-full max-w-[300px] shrink-0 flex-col justify-between self-center rounded-box p-6 md:max-w-[340px] md:self-start md:p-8 ${coverClass(info.cover)}`}>
            <span aria-hidden className="flex gap-1.5">
              <span className="size-2.5 rounded-full bg-(--sv-dot-1) md:size-3" />
              <span className="size-2.5 rounded-full bg-(--sv-dot-2) md:size-3" />
            </span>
            <span className="sv-display text-[30px] leading-[1.1] md:text-[40px]">{info.bookTitle}</span>
          </div>
          <div className="flex flex-col gap-1">
            <h2 className="text-22 font-bold leading-tight md:text-26">{info.chapterTitle}</h2>
            <p className="text-15 text-primary-content/80 md:text-base">
              <Spaced>
                {info.chapterLabel}
                {info.voice}
              </Spaced>
            </p>
          </div>
          <Progress controls={controls} />
          <Transport controls={controls} />
          <div className="flex items-center gap-2">
            <RateButton controls={controls} />
            <VolumeButton />
            <button
              type="button"
              onClick={toChapters}
              className="ml-auto flex h-9 shrink-0 items-center gap-1.5 rounded-selector bg-primary-content/10 px-3.5 text-sm font-bold hover:bg-primary-content/20"
            >
              <ListIcon className="size-4" />
              {t('player.chapters')}
            </button>
          </div>
        </section>

        {/* Tekst: sætningerne følger oplæsningen. På desktop altid til højre. */}
        <section
          aria-label={t('player.text')}
          className={`min-h-0 flex-1 flex-col md:flex md:h-full md:max-h-[640px] ${view === 'text' ? 'flex' : 'hidden'}`}
        >
          <p className="flex items-center gap-2 px-6 pt-1 text-sm text-primary-content/80 md:px-0 md:text-15">
            <AudioLinesIcon className="size-4 text-accent" />
            {t('player.following')}
          </p>
          <Lyrics lines={lines} sentence={sentence} words={words} time={controls.time} onJump={onJump} active={open} view={view} />
          <div className="flex flex-col gap-3 px-6 pb-7 pt-2 md:hidden">
            <Progress controls={controls} />
            <div className="flex items-center gap-2">
              <RateButton controls={controls} />
              <div className="flex-1">
                <Transport controls={controls} compact />
              </div>
            </div>
          </div>
        </section>
      </div>
    </motion.div>
  );
}

// Sætningerne som lyrics: læste og kommende står dæmpet. I den aktuelle
// lyser ordene op ét ad gangen, når de siges, og ordet, der siges, løfter sig
// lidt. Et tryk på en sætning springer lyden derhen. Læste sætninger er mindst 24
// px og fede, fordi cream/50 på bordeaux kun består som stor tekst (4,46:1).
function Lyrics({
  lines,
  sentence,
  words,
  time,
  onJump,
  active,
  view,
}: {
  lines: Sentence[];
  sentence: number;
  words: ChapterWord[];
  time: number;
  onJump: (line: Sentence) => void;
  active: boolean;
  view: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = lines[sentence];
  // Ordene i den aktuelle sætning, og hvilket af dem der siges nu (-1 før det første).
  const inLine = useMemo(
    () =>
      current
        ? words.filter((w) => w.paragraphId === current.paragraphId && w.from >= current.from && w.from < current.to)
        : [],
    [current, words],
  );
  // Ordene står i tidsorden, så det sidste, der er begyndt, er antallet minus 1.
  const spoken = inLine.filter((w) => time >= w.start).length - 1;

  // Også når teksten bliver synlig (arket åbnes, eller man skifter til Tekst).
  useEffect(() => {
    if (!active) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    refs.current[sentence]?.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
  }, [sentence, active, view]);

  return (
    <div data-no-drag className="min-h-0 flex-1 overflow-y-auto px-6 py-4 [mask-image:linear-gradient(to_bottom,transparent,#000_40px,#000_80%,transparent)] md:px-0">
      <div className="flex flex-col gap-1.5 py-[30vh] md:gap-2">
        {lines.map((line, index) => (
          <button
            key={`${line.paragraphId}-${line.from}`}
            ref={(el) => {
              refs.current[index] = el;
            }}
            type="button"
            onClick={() => onJump(line)}
            aria-current={index === sentence ? 'true' : undefined}
            className={`rounded-lg py-1.5 text-left text-[26px] font-bold leading-[1.3] transition-colors duration-300 hover:text-primary-content md:text-[34px] ${
              index === sentence
                ? 'text-primary-content'
                : index < sentence
                  ? 'text-primary-content/50'
                  : 'text-primary-content/62'
            }`}
          >
            {index === sentence && inLine.length > 0 ? <SpokenWords line={line} words={inLine} spoken={spoken} /> : line.text}
          </button>
        ))}
      </div>
    </div>
  );
}

// Den aktuelle sætning ord for ord. Mellemrum og tegn mellem ordene står som
// i teksten, så sætningen ser ens ud, før og mens den læses.
function SpokenWords({ line, words, spoken }: { line: Sentence; words: ChapterWord[]; spoken: number }) {
  const end = (word: ChapterWord | undefined) => (word ? word.to - line.from : 0);
  return (
    <>
      {words.map((word, i) => {
        const from = word.from - line.from;
        return (
          <span key={word.from}>
            {line.text.slice(end(words[i - 1]), from)}
            <span
              className={`inline-block transition-[color,translate] duration-300 ease-out motion-reduce:transition-none ${
                i === spoken
                  ? '-translate-y-0.5 text-primary-content motion-reduce:translate-y-0'
                  : i < spoken
                    ? 'text-primary-content'
                    : 'text-primary-content/50'
              }`}
            >
              {line.text.slice(from, end(word))}
            </span>
          </span>
        );
      })}
      {line.text.slice(end(words.at(-1)))}
    </>
  );
}
