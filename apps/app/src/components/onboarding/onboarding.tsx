import { useCompleteOnboarding } from '@storvify/api-client';
import { motion } from 'motion/react';
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { IconType } from 'react-icons';
import { useNavigate } from 'react-router';
import { useI18n, type Key } from '../../i18n/i18n';
import { BookOpenIcon, BooksIcon, MaximizeIcon, MinimizeIcon, PauseIcon, PlayIcon, PlusIcon, UserIcon, XIcon } from '../icons';
import { SheetHandle, useDragToClose } from '../ui/drag-to-close';
import { newBookPath } from '../../lib/paths';
import { clock } from '@storvify/shared';

// Onboardingen i dashboardet for en ny bruger (#119): først en velkomst med
// en video og "Sådan bliver din bog til" (#128). "Opret min bog" går til
// "Hvilken bog vil du skabe?", og turen (#121) venter, til man kommer tilbage.
// "Ikke nu" viser turen med det samme, og Escape lukker det hele. Har brugeren
// allerede en bog, springes velkomsten over. Profilen markeres som onboardet,
// når velkomsten lukkes, eller turen er slut eller springes over. Genindlæses
// siden uden en bog, starter den forfra.

// back: tilbage i biblioteket, men turen er ikke begyndt.
type Phase = 'welcome' | 'back' | 'tour' | 'done';

// Den, der valgte "Opret min bog". Biblioteket forsvinder imens, så det kan
// ikke ligge i komponenten.
let createdBy: string | null = null;

export function Onboarding({
  userId,
  hasBook,
  loading,
}: {
  userId: string;
  hasBook: boolean;
  // Bøgerne hentes. Turen venter, så målene ikke skiftes ud under den.
  loading: boolean;
}) {
  const [phase, setPhase] = useState<Phase>(() => (hasBook || createdBy === userId ? 'back' : 'welcome'));
  // I næste billede, så bøgerne står på siden, før turen leder efter sine mål.
  useEffect(() => {
    if (phase !== 'back' || loading) return;
    const frame = requestAnimationFrame(() => setPhase('tour'));
    return () => cancelAnimationFrame(frame);
  }, [phase, loading]);
  const complete = useCompleteOnboarding(userId);
  const navigate = useNavigate();
  // Lukker med det samme i stedet for at vente på, at profilen er gemt.
  const finish = () => {
    setPhase('done');
    complete.mutate();
  };

  if (phase === 'welcome') {
    return (
      <Welcome
        onCreate={() => {
          createdBy = userId;
          navigate(newBookPath());
        }}
        onLater={() => setPhase('tour')}
        onClose={finish}
      />
    );
  }
  if (phase === 'tour') return <Tour onSkip={finish} onDone={finish} />;
  return null;
}

// ---------------------------------------------------------------- Velkomst

// Demovideo fra Pexels, indtil vi har vores egen. Den ligger i appen, så
// brugerens browser ikke henter noget fra en tredjepart.
const VIDEO = '/onboarding/intro.mp4';

// Udkastet fra #128: det, brugeren skal forstå, før de starter interviewet.
const how: Key[] = [
  'onboarding.welcome.how.interview',
  'onboarding.welcome.how.facts',
  'onboarding.welcome.how.write',
  'onboarding.welcome.how.read',
];

type Choice = 'create' | 'later';

// Et bundark på mobil og en dialog midt på skærmen fra sm. Den lukker ikke ved
// klik udenfor; "Ikke nu" går til turen, og Escape og træk ned lukker hele
// onboardingen. Billedet øverst åbner videoen i en stor afspiller.
function Welcome({
  onCreate,
  onLater,
  onClose,
}: {
  onCreate: () => void;
  onLater: () => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const choice = useRef<Choice | null>(null);
  const drag = useDragToClose(() => ref.current?.close());

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  const choose = (next: Choice) => {
    choice.current = next;
    ref.current?.close();
  };

  const [watching, setWatching] = useState(false);
  const [duration, setDuration] = useState<number | null>(null);

  return (
    <>
      <dialog
        ref={ref}
        className="modal modal-bottom sm:modal-middle"
        aria-labelledby={titleId}
        onClose={() => {
          if (choice.current === 'create') onCreate();
          else if (choice.current === 'later') onLater();
          else onClose();
        }}
      >
        <motion.div
          {...drag.sheet}
          className="modal-box flex max-h-[90dvh] flex-col overflow-y-auto bg-base-100 p-0 sm:max-w-xl"
        >
          <div {...drag.handle} className="flex shrink-0 justify-center py-3 sm:hidden">
            <SheetHandle />
          </div>
          {/* Billedet går helt ud til kanten. Det er videoens første billede,
            der står stille, til den åbnes i afspilleren. */}
          <button
            type="button"
            onClick={() => setWatching(true)}
            aria-label={t('onboarding.welcome.play')}
            className="group relative block shrink-0 cursor-pointer bg-base-300"
          >
            <video
              src={`${VIDEO}#t=0.1`}
              muted
              playsInline
              preload="metadata"
              tabIndex={-1}
              aria-hidden
              onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
              className="pointer-events-none block aspect-video w-full object-cover"
            />
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="flex size-16 items-center justify-center rounded-full bg-base-100 text-primary shadow-(--sv-shadow-menu) group-hover:bg-base-200">
                <PlayIcon className="ml-1 size-7" />
              </span>
            </span>
            {duration !== null && (
              <span className="absolute right-4 bottom-3.5 flex gap-1.5 rounded-full bg-primary px-2.5 py-1 text-13 font-medium text-primary-content">
                {t('onboarding.welcome.watch')}
                <span className="tabular-nums opacity-75">{clock(duration)}</span>
              </span>
            )}
          </button>
          <div className="flex flex-col p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-8">
            <span className="sv-eyebrow">{t('onboarding.welcome.eyebrow')}</span>
            <h2 id={titleId} className="sv-display mt-1 text-[26px] leading-tight sm:text-[30px]">
              {t('onboarding.welcome.title')}
            </h2>
            {/* På mobil er trinene klappet sammen, så knapperne kan ses uden at
                rulle. På desktop er der plads til at vise dem fra start. */}
            <details className="collapse collapse-arrow mt-4 shrink-0 rounded-box bg-base-200 sm:hidden">
              <summary className="collapse-title font-bold">{t('onboarding.welcome.how')}</summary>
              <ol className="collapse-content flex flex-col gap-3 text-15 leading-snug">
                {how.map((key, i) => (
                  <li key={key} className="flex gap-3">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-13 font-bold text-primary-content">
                      {i + 1}
                    </span>
                    {t(key)}
                  </li>
                ))}
              </ol>
            </details>
            <section className="mt-6 hidden rounded-box bg-base-200 p-6 sm:block">
              <h3 className="text-17 font-bold">{t('onboarding.welcome.how')}</h3>
              <ol className="mt-4 flex flex-col gap-4 text-base leading-snug">
                {how.map((key, i) => (
                  <li key={key} className="flex items-start gap-3.5">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-content">
                      {i + 1}
                    </span>
                    <span className="pt-0.5">{t(key)}</span>
                  </li>
                ))}
              </ol>
            </section>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:mt-8 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => choose('later')}
                className="btn btn-ghost btn-lg rounded-full text-lg font-medium"
              >
                {t('onboarding.welcome.later')}
              </button>
              <button
                type="button"
                onClick={() => choose('create')}
                className="btn btn-primary btn-lg rounded-full text-lg font-medium"
              >
                {t('onboarding.welcome.create')}
              </button>
            </div>
          </div>
        </motion.div>
      </dialog>
      {/* Uden for velkomsten, så afspillerens onClose ikke når velkomstens. */}
      {watching && <Player onClose={() => setWatching(false)} />}
    </>
  );
}

// Den store afspiller. Den starter af sig selv og lukker, når videoen er
// færdig. Betjeningen ligger nederst inde i videoen og er kun afspil/pause,
// tidslinjen (.sv-seek), tiden tilbage og fuld skærm. Fuld skærm gælder
// rammen, så betjeningen følger med; på iPhone, hvor kun selve videoen kan
// vises i fuld skærm, vises knappen ikke. Krydset, Escape og klik udenfor
// lukker den.
function Player({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(true);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    ref.current?.showModal();
    const change = () => setFullscreen(document.fullscreenElement !== null);
    document.addEventListener('fullscreenchange', change);
    return () => document.removeEventListener('fullscreenchange', change);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void box.current?.requestFullscreen();
  };

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) void v.play();
    else v.pause();
  };

  return (
    <dialog
      ref={ref}
      className="modal"
      aria-label={t('onboarding.welcome.video')}
      onClose={onClose}
    >
      <div
        ref={box}
        className="modal-box sv-book relative max-h-none w-[min(92vw,72rem)] max-w-none overflow-hidden rounded-box bg-black p-0 shadow-(--sv-shadow-menu) [&:fullscreen]:flex [&:fullscreen]:items-center [&:fullscreen]:rounded-none"
      >
        <video
          ref={video}
          src={VIDEO}
          autoPlay
          playsInline
          onClick={toggle}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
          onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
          onEnded={() => ref.current?.close()}
          className="block aspect-video max-h-full w-full cursor-pointer"
        />
        <form method="dialog" className="absolute top-3 right-3 sm:top-4 sm:right-4">
          <button
            type="submit"
            aria-label={t('onboarding.close')}
            className="btn btn-circle btn-sm border-0 sm:btn-md bg-base-100 text-base-content shadow-(--sv-shadow-menu) hover:bg-base-200"
          >
            <XIcon className="size-4 sm:size-5" />
          </button>
        </form>
        <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-linear-to-t from-black/60 to-transparent px-3 pt-8 pb-3 text-13 tabular-nums text-primary-content sm:gap-4 sm:px-6 sm:pb-5">
          <button
            type="button"
            onClick={toggle}
            aria-label={t(playing ? 'player.pause' : 'player.play')}
            className="btn btn-circle btn-sm shrink-0 border-0 bg-primary-content sm:btn-md text-primary hover:bg-primary-content/85"
          >
            {playing ? <PauseIcon className="size-4 sm:size-5" /> : <PlayIcon className="ml-0.5 size-4 sm:size-5" />}
          </button>
          <input
            type="range"
            min={0}
            max={duration || 1}
            step={0.1}
            value={Math.min(time, duration || 1)}
            onChange={(event) => {
              if (video.current) video.current.currentTime = Number(event.currentTarget.value);
            }}
            aria-label={t('onboarding.welcome.progress')}
            className="sv-seek min-w-0 flex-1"
            style={{ '--progress': `${duration ? Math.min(100, (time / duration) * 100) : 0}%` } as CSSProperties}
          />
          <span className="w-10">-{clock(Math.max(0, duration - time))}</span>
          {document.fullscreenEnabled && (
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={t(fullscreen ? 'onboarding.welcome.exitFullscreen' : 'onboarding.welcome.fullscreen')}
              className="btn btn-circle btn-ghost btn-sm shrink-0 border-0 text-primary-content sm:btn-md hover:bg-primary-content/15"
            >
              {fullscreen ? <MinimizeIcon className="size-4 sm:size-5" /> : <MaximizeIcon className="size-4 sm:size-5" />}
            </button>
          )}
        </div>
      </div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t('onboarding.close')}</button>
      </form>
    </dialog>
  );
}

// ---------------------------------------------------------------- Turen

// Hvert trin peger på et element med data-tour. Står det samme mål flere
// steder (fx "Ny bog" i headeren på desktop og som kort på mobil), bruges det
// første, der er synligt. Et trin uden synligt mål springes over. Er målet et
// eksempel (data-example, fx "Fortsæt hvor du slap" for en bruger uden bøger),
// vises trinnets example-tekst. Ikonets bevægelse (index.css): plusset drejer
// ind, bogen vender, bøgerne vipper, profilen popper.
const steps: {
  target: string;
  icon: IconType;
  motion: string;
  title: Key;
  text: Key;
  example?: Key;
}[] = [
  {
    target: 'new-book',
    icon: PlusIcon,
    motion: 'sv-tour-spin',
    title: 'onboarding.tour.newBook.title',
    text: 'onboarding.tour.newBook',
  },
  {
    target: 'continue',
    icon: BookOpenIcon,
    motion: 'sv-tour-flip',
    title: 'onboarding.tour.continue.title',
    text: 'onboarding.tour.continue',
    example: 'onboarding.tour.continueExample',
  },
  {
    target: 'book',
    icon: BooksIcon,
    motion: 'sv-tour-tilt',
    title: 'onboarding.tour.book.title',
    text: 'onboarding.tour.book',
    example: 'onboarding.tour.bookExample',
  },
  {
    target: 'profile',
    icon: UserIcon,
    motion: 'sv-tour-pop',
    title: 'onboarding.tour.profile.title',
    text: 'onboarding.tour.profile',
  },
];

function findTarget(target: string): HTMLElement | null {
  const all = document.querySelectorAll<HTMLElement>(`[data-tour="${target}"]`);
  return [...all].find((element) => element.getClientRects().length > 0) ?? null;
}

// Målets kasse, dets runding og skærmens størrelse, målt i hvert billede.
type Rect = {
  top: number;
  left: number;
  width: number;
  height: number;
  radius: number;
  vw: number;
  vh: number;
};

function same(a: Rect, b: Rect): boolean {
  return (Object.keys(a) as (keyof Rect)[]).every((key) => a[key] === b[key]);
}

// Afstand mellem elementet og fremhævningen, og mellem fremhævningen og kortet.
const PAD = 6;
const GAP = 14;
// Pilen på kortet, der peger på målet.
const ARROW = 14;

// Fremhævningen: målets kasse med PAD rundt om og målets egen runding, så en
// pilleknap får en pille og et kort et kort.
function spot(rect: Rect) {
  const width = rect.width + PAD * 2;
  const height = rect.height + PAD * 2;
  return {
    x: rect.left - PAD,
    y: rect.top - PAD,
    width,
    height,
    radius: Math.min(rect.radius + PAD, width / 2, height / 2),
  };
}

// Sløret dækker hele skærmen med et hul omkring målet, så målet står skarpt.
// Det er en maske og ikke clip-path: Chrome klipper ikke backdrop-filter med
// en clip-path, så hele siden blev sløret, og dele af den forsvandt. Hullet er
// et afrundet rektangel, der trækkes fra en fuld flade. Rektanglets billede
// ændres kun, når målets størrelse gør; mens siden ruller, flyttes det bare med
// mask-position. Et nyt billede i hvert billede fik sløret til at hakke på mobil.
function mask(rect: Rect): CSSProperties {
  const { x, y, width: w, height: h, radius: r } = spot(rect);
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}'>` +
    `<rect width='${w}' height='${h}' rx='${r}'/></svg>`;
  return {
    maskImage: `linear-gradient(#000, #000), url("data:image/svg+xml,${encodeURIComponent(svg)}")`,
    maskSize: `100% 100%, ${w}px ${h}px`,
    maskPosition: `0 0, ${x}px ${y}px`,
    maskRepeat: 'no-repeat',
    maskComposite: 'exclude',
  };
}

function Tour({ onSkip, onDone }: { onSkip: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const [visible] = useState(() => steps.filter((step) => findTarget(step.target)));
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [bubbleHeight, setBubbleHeight] = useState(0);
  const bubble = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const step = visible[index];
  const last = index === visible.length - 1;

  // Uden et eneste mål er der intet at vise; så går turen direkte videre.
  useEffect(() => {
    if (visible.length === 0) onDone();
  }, [visible, onDone]);

  // Rul målet frem, og følg det, mens siden ruller eller skifter størrelse.
  useEffect(() => {
    if (!step) return;
    const element = findTarget(step.target);
    if (!element) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    element.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
    let frame = 0;
    const measure = () => {
      const box = element.getBoundingClientRect();
      const measured: Rect = {
        top: box.top,
        left: box.left,
        width: box.width,
        height: box.height,
        radius: parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0,
        vw: window.innerWidth,
        vh: window.innerHeight,
      };
      setRect((previous) => (previous && same(previous, measured) ? previous : measured));
      frame = requestAnimationFrame(measure);
    };
    measure();
    next.current?.focus();
    return () => cancelAnimationFrame(frame);
  }, [step]);

  useLayoutEffect(() => {
    if (bubble.current) setBubbleHeight(bubble.current.offsetHeight);
  }, [index, rect]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onSkip();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onSkip]);

  if (!step || !rect) return null;

  // Kortet står under målet, hvis der er plads, ellers over det. Det holder
  // sig inden for skærmen med 16 px til kanten, og pilen peger på målets midte.
  const highlight = spot(rect);
  const width = Math.min(380, rect.vw - 32);
  const below = highlight.y + highlight.height + GAP + bubbleHeight < rect.vh - 16;
  const top = Math.max(
    16,
    below ? highlight.y + highlight.height + GAP : highlight.y - GAP - bubbleHeight,
  );
  const left = Math.min(Math.max(16, rect.left + rect.width / 2 - width / 2), rect.vw - width - 16);
  const arrowLeft = Math.min(
    Math.max(24, rect.left + rect.width / 2 - left - ARROW / 2),
    width - 24 - ARROW,
  );
  const Icon = step.icon;
  const text =
    step.example && findTarget(step.target)?.hasAttribute('data-example') ? step.example : step.text;

  return (
    <div
      className="fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-label={t('onboarding.tour.label')}
    >
      {/* Siden bag sløres undtagen målet. Klik på siden bag gør intet. */}
      <div
        className="sv-overlay fixed inset-0"
        style={mask(rect)}
      />
      {/* En lys kant og en blød skygge løfter målet fra den slørede side. Den
          flytter sig uden overgang, så den følger hullet, mens siden ruller.
          Indeni pulserer en koral ring, når siden er rullet frem til målet;
          key genstarter den for hvert trin. */}
      <div
        key={index}
        aria-hidden
        className="pointer-events-none fixed shadow-(--sv-shadow-menu) ring-2 ring-base-100"
        style={{
          top: highlight.y,
          left: highlight.x,
          width: highlight.width,
          height: highlight.height,
          borderRadius: highlight.radius,
        }}
      >
        <span className="sv-tour-pulse absolute inset-0 rounded-[inherit]" />
      </div>
      {/* Kortet glider ind, når turen starter. For hvert trin genstarter key
          ikonets og tekstens animationer, mens kortet selv og prikkerne
          bliver stående, så prikkerne kan glide. */}
      <div
        ref={bubble}
        className="sv-tour-in fixed flex flex-col gap-5 rounded-box bg-base-100 p-5 shadow-(--sv-shadow-menu)"
        style={{ top, left, width }}
      >
        <span
          aria-hidden
          className="absolute rotate-45 rounded-[3px] bg-base-100"
          style={{
            width: ARROW,
            height: ARROW,
            left: arrowLeft,
            ...(below ? { top: -ARROW / 2 } : { bottom: -ARROW / 2 }),
          }}
        />
        <button
          type="button"
          onClick={onSkip}
          aria-label={t('onboarding.skip')}
          className="btn btn-ghost btn-circle btn-sm absolute top-3 right-3"
        >
          <XIcon className="size-[18px]" />
        </button>
        <div aria-live="polite" className="flex items-start gap-4 pr-8">
          <span
            key={`icon-${index}`}
            className={`${step.motion} flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-content`}
          >
            <Icon className="size-5" />
          </span>
          <div key={`text-${index}`} className="flex min-w-0 flex-col gap-1">
            <h2 className="sv-tour-in sv-tour-in-1 text-lg font-bold leading-tight">{t(step.title)}</h2>
            <p className="sv-tour-in sv-tour-in-2 sv-muted text-15 leading-snug">{t(text)}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div
            role="img"
            aria-label={t('onboarding.step', { current: index + 1, total: visible.length })}
            className="mr-auto flex gap-1.5"
          >
            {visible.map((item, i) => (
              <span
                key={item.target}
                className={`h-1.5 rounded-full transition-[width,background-color] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none ${
                  i === index ? 'w-5 bg-primary' : 'w-1.5 bg-base-content/20'
                }`}
              />
            ))}
          </div>
          {index > 0 && (
            <button
              type="button"
              onClick={() => setIndex(index - 1)}
              className="btn btn-ghost rounded-full"
            >
              {t('onboarding.back')}
            </button>
          )}
          <button
            ref={next}
            type="button"
            onClick={() => (last ? onDone() : setIndex(index + 1))}
            className="btn btn-primary rounded-full px-6"
          >
            {t(last ? 'onboarding.done' : 'onboarding.next')}
          </button>
        </div>
      </div>
    </div>
  );
}
