import type { Book } from '@storvify/shared';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useI18n } from '../../i18n/i18n';
import { bookOverviewPath } from '../../lib/stages';
import { BooksIcon, CheckIcon, ChevronLeftIcon } from '../icons';
import { bookPath } from '../../lib/paths';

// Fælles ramme for trinnene efter interviewet (fakta, disposition), så de har
// samme udtryk: tilbage til bogens overblik, bogens titel, indhold og en bund.
// Rammen har overblikkets bredde (STORY_WIDTH), så siden ikke springer ind,
// når man kommer fra overblikket eller svarene.

/** Den smalle bredde til interviewet og andet, man læser eller fortæller i. */
export const FLOW_WIDTH = 'max-w-5xl';

/**
 * Overblikkets og svarenes bredde: samme som biblioteket
 * (layout/app-layout.tsx), så siderne ikke springer ind, når man går mellem dem.
 */
export const STORY_WIDTH = 'max-w-[1440px] xl:px-24';

// Med title står sidens navn i midten af headeren (som "Dine svar"), og
// bogens titel står ikke over indholdet. action er fx en hjælpeknap til højre.
export function FlowPage({
  book,
  title,
  action,
  children,
}: {
  book: Book;
  title?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useI18n();
  // En færdig bog har intet overblik over konstruktionen; vejen tilbage er bogen.
  const ready = book.progress.stage === 'ready';
  return (
    <div className="flex min-h-dvh flex-col">
      <FlowBackBar
        to={ready ? bookPath(book, 'read') : bookOverviewPath(book)}
        label={t(ready ? 'book.toBook' : 'book.toOverview')}
        width={STORY_WIDTH}
        title={title}
        action={action}
      />
      <main
        className={`mx-auto flex w-full flex-1 ${STORY_WIDTH} flex-col px-4 pt-6 sm:px-8 lg:px-12 lg:pt-10 lg:short:pt-6`}
      >
        {!title && <p className="sv-eyebrow [overflow-wrap:anywhere]">{book.title}</p>}
        {children}
      </main>
    </div>
  );
}

/**
 * Tilbage-linket står fast øverst med sidens baggrund, så man altid kan komme
 * ud, også langt nede på en lang side. width er sidens max-bredde, så linket
 * flugter med indholdet.
 */
// Sidens titel (`title`) står i midten af headeren og `action` (fx en
// hjælpeknap) til højre, på alle skærme. På mobil er tilbage en rund knap med
// en pil til venstre, samme sted som krydset i interviewets header og i samme
// stil som hjælpeknappen; med `short` (fx "Bibliotek") står det korte navn ved
// pilen i en afrundet knap. Fra sm er tilbage den samme afrundede knap med
// hele teksten. Går knappen til biblioteket, viser den bøger i stedet for
// pilen, ligesom biblioteket i bundmenuen.
export function FlowBackBar({
  to,
  label,
  width,
  short,
  title,
  action,
  hidden = false,
}: {
  to: string;
  label: string;
  width: string;
  short?: string;
  title?: ReactNode;
  action?: ReactNode;
  // Glider op og væk, fx mens man ruller ned i et kapitel. Har noget i den
  // fokus (tastatur), står den fremme.
  hidden?: boolean;
}) {
  const library = to === '/';
  const Icon = library ? BooksIcon : ChevronLeftIcon;
  return (
    <div
      className={`sticky top-0 z-20 border-b border-base-300 bg-base-100 pt-[env(safe-area-inset-top)] transition-[translate] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] focus-within:translate-y-0 motion-reduce:transition-none ${
        hidden ? '-translate-y-full' : 'translate-y-0'
      }`}
    >
      <div
        className={`mx-auto grid h-16 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 px-4 sm:h-14 sm:px-8 lg:px-12 ${width}`}
      >
        <Link
          to={to}
          aria-label={label}
          title={label}
          className={`btn border-0 bg-base-200 hover:bg-base-300 -ml-1 justify-self-start sm:hidden ${
            short ? `rounded-full pr-4 text-[15px] font-medium ${library ? 'gap-1.5 pl-3' : 'gap-1 pl-2.5'}` : 'btn-circle'
          }`}
        >
          <Icon className="size-5" />
          {short}
        </Link>
        <Link
          to={to}
          className={`btn border-0 bg-base-200 hover:bg-base-300 -ml-1 shrink-0 justify-self-start rounded-full pr-4 text-[15px] font-medium whitespace-nowrap max-sm:hidden ${
            library ? 'gap-1.5 pl-3' : 'gap-1 pl-2.5'
          }`}
        >
          <Icon className="size-5" />
          {label}
        </Link>
        <div className="max-w-[calc(100vw-8.5rem)] min-w-0 text-center sm:max-w-[50vw]">
          {title && <h1 className="truncate text-[17px] font-bold">{title}</h1>}
        </div>
        <div className="flex justify-end">{action}</div>
      </div>
    </div>
  );
}

/**
 * En fade over en fast bund, så indhold, der glider ind under den, toner ud, og
 * man kan se, at siden fortsætter længere nede.
 */
export const FADE_ABOVE =
  'before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-10 before:bg-linear-to-t before:from-base-100 before:to-transparent';

/**
 * Bunden står fast nederst. Mobil: knappen i fuld bredde med noten under.
 * Desktop: noten i midten og knappen til højre.
 */
export function FlowFooter({
  note,
  error,
  children,
}: {
  note?: ReactNode;
  error?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      className={`sticky bottom-0 -mx-4 mt-10 flex flex-col gap-3 bg-base-100 ${FADE_ABOVE} px-4 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))] sm:-mx-8 sm:px-8 lg:-mx-12 lg:flex-row lg:items-center lg:gap-6 lg:px-12 lg:pb-6 xl:-mx-24 xl:px-24`}
    >
      {error}
      <div className="flex flex-col lg:order-last lg:ml-auto lg:shrink-0">{children}</div>
      {note && <p className="text-center text-[15px] sv-muted lg:flex-1 lg:text-left">{note}</p>}
    </div>
  );
}

/** Knappens klasser i bunden: fuld bredde på mobil, egen bredde på desktop. */
export const FLOW_BUTTON = 'btn btn-primary btn-lg w-full text-lg font-medium lg:w-auto lg:px-10';

// Hvor kortene starter i scenen, og hvor langt de glider ned i bogen. Alt er i
// procent og cqw (scenens bredde), så scenen skalerer med skærmen.
const CHIPS: { side: 'left' | 'right'; x: string; top: string; dx: string; dy: string }[] = [
  { side: 'left', x: '2%', top: '0%', dx: '26cqw', dy: '44cqw' },
  { side: 'right', x: '2%', top: '5%', dx: '-26cqw', dy: '41cqw' },
  { side: 'left', x: '12%', top: '17%', dx: '18cqw', dy: '33cqw' },
  { side: 'right', x: '10%', top: '21%', dx: '-18cqw', dy: '30cqw' },
  { side: 'left', x: '0%', top: '32%', dx: '28cqw', dy: '21cqw' },
  { side: 'right', x: '0%', top: '35%', dx: '-28cqw', dy: '19cqw' },
];

interface WaitingStep {
  label: string;
  // Fra hvilken procent trinnet er det aktuelle, når trinnet ikke kendes.
  from: number;
}

/**
 * Mens AI'en arbejder: en linje viser, hvor langt vi cirka er, og trinnene
 * under den, hvad vi er i gang med. Ét AI-kald kan ikke måles undervejs, så
 * linjen følger den typiske varighed fra startedAt og standser lige før mål,
 * til siden selv skifter. Trinnene er et skøn, medmindre current siger,
 * hvilket trin vi er på. Under linjen står, hvor lang tid der cirka er tilbage.
 */
export function WaitingProgress({
  steps,
  startedAt,
  expectedSeconds,
  current: known,
}: {
  steps: WaitingStep[];
  startedAt: string | null;
  expectedSeconds: number;
  current?: number;
}) {
  const { t } = useI18n();
  const { percent, left } = useEstimate(startedAt, expectedSeconds);
  const current = known ?? steps.reduce((found, step, i) => (percent >= step.from ? i : found), 0);

  return (
    <>
      <progress
        className="progress progress-primary h-2 w-full"
        value={percent}
        max={100}
        aria-label={t('wait.progress')}
      />
      <p className="mt-1.5 text-sm sv-muted">
        {left > 60
          ? t('wait.leftMinutes', { n: Math.ceil(left / 60) })
          : left > 0
            ? t('wait.leftSoon')
            : t('wait.leftAlmost')}
      </p>
      <ol className="mt-3 flex flex-col gap-2">
        {steps.map((step, i) => (
          <li
            key={step.label}
            aria-current={i === current ? 'step' : undefined}
            className={`flex items-center gap-3 text-[15px] ${i === current ? 'font-bold' : i > current ? 'sv-muted' : ''}`}
          >
            {i < current ? (
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-content">
                <CheckIcon className="size-3" />
              </span>
            ) : i === current ? (
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-primary">
                <span className="sv-now size-1.5 rounded-full bg-primary" />
              </span>
            ) : (
              <span className="size-5 shrink-0 rounded-full border-2 border-base-300" />
            )}
            {step.label}
          </li>
        ))}
      </ol>
      <p role="status" className="sr-only">
        {steps[current]?.label}
      </p>
    </>
  );
}

/**
 * Scenen, hvor kort glider ind i en bog, der skrives. Den står i overblikket i
 * kortets sted, mens vi læser svarene, lægger kapitlerne og skriver bogen.
 */
export function BookScene({ chips, className }: { chips: string[]; className: string }) {
  const cycle = Math.max(chips.length, 4) * 1.6;
  return (
    <div
      aria-hidden
      className={`relative aspect-[10/7] w-full [container-type:inline-size] ${className}`}
    >
      {chips.slice(0, 12).map((label, i) => {
        const chip = CHIPS[i % CHIPS.length]!;
        return (
          <span
            key={`${label}-${i}`}
            className="sv-chip absolute z-10 block max-w-[52cqw] truncate rounded-full border border-base-300 bg-base-200 px-[3.4cqw] text-[3.4cqw] leading-[8.4cqw]"
            style={
              {
                [chip.side]: chip.x,
                top: chip.top,
                '--dx': chip.dx,
                '--dy': chip.dy,
                animationDelay: `${i * 1.6}s`,
                animationDuration: `${cycle}s`,
              } as CSSProperties
            }
          >
            {label}
          </span>
        );
      })}

      <div className="absolute bottom-0 left-1/2 flex h-[50%] w-[78%] -translate-x-1/2 overflow-hidden rounded-[1.6cqw] border border-base-300 bg-white dark:bg-base-200">
        <div className="flex flex-1 flex-col gap-[2.2cqw] border-r border-base-300 px-[4.5cqw] py-[5cqw]">
          {[100, 84, 100, 60, 100, 72].map((width, i) => (
            <span
              key={i}
              className="h-[1.3cqw] rounded-full bg-base-300"
              style={{ width: `${width}%` }}
            />
          ))}
        </div>
        <div className="flex flex-1 flex-col gap-[2.2cqw] px-[4.5cqw] py-[5cqw]">
          {[100, 90, 100, 76, 100, 50].map((width, i) => (
            <span
              key={i}
              className="sv-line h-[1.3cqw] rounded-full bg-base-300"
              style={{ width: `${width}%`, animationDelay: `${i * 0.8}s` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

// Lineært op til 90 % over den typiske varighed, derefter langsomt mod 98 %,
// så linjen aldrig står helt stille og aldrig når mål, før siden skifter.
// left er de sekunder, der typisk er tilbage (0, når tiden er gået).
function useEstimate(
  startedAt: string | null,
  expectedSeconds: number,
): { percent: number; left: number } {
  const [start] = useState(() => (startedAt ? Date.parse(startedAt) : Date.now()));
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const elapsed = Math.max(0, (now - start) / 1000);
  const percent =
    elapsed < expectedSeconds
      ? (90 * elapsed) / expectedSeconds
      : 90 + 8 * (1 - Math.exp(-(elapsed - expectedSeconds) / expectedSeconds));
  return { percent: Math.round(percent), left: Math.max(0, expectedSeconds - elapsed) };
}
