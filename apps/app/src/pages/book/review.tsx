import { useApproveChapters, useBook, useBookChapters } from '@storvify/api-client';
import {
  approvedChapters,
  OPEN_REQUEST_STATUSES,
  pageCount,
  wordDiff,
  type Book,
  type BookChapters,
} from '@storvify/shared';
import type { Session } from '@supabase/supabase-js';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useOutletContext, useParams } from 'react-router';
import { FormError } from '../../components/ui/form-error';
import { ApproveBookDialog } from '../../components/book/approve-book-dialog';
import { ChapterRequestPanel } from '../../components/book/chapter-request';
import {
  FADE_ABOVE,
  FLOW_BUTTON,
  FLOW_WIDTH,
  FlowBackBar,
  FlowFooter,
  FlowPage,
} from '../../components/book/flow';
import { ParagraphActions, ReportPanel, type ParagraphAction } from '../../components/book/report-text';
import { ReviewGuide, reviewGuideSeen } from '../../components/book/review-guide';
import { SoundWave } from '../../components/player/active-player';
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  HelpIcon,
  LockIcon,
  PencilIcon,
} from '../../components/icons';
import { LoadingScreen } from '../../components/ui/splash-screen';
import { useI18n } from '../../i18n/i18n';
import { Spaced } from '../../components/ui/spaced';
import { bookPath } from '../../lib/paths';
import { guideSeen, markGuideSeen } from '../../lib/guide-seen';

// Gennemlæsningen (docs/BOOK_PIPELINE.md, "Gennemlæsning og lås"), designet
// "Læs og godkend": kapitlerne som kort med nummer, titel og sidetal, og
// "Godkend bogen" i bunden. Hvert kapitel godkendes med "Godkend og næste" på
// kapitlets side, og bogen kan først godkendes, når alle kapitler er det.
// Godkendelsen låser teksten, så den er klar til oplæsning. Hvilke kapitler
// der er godkendt, gemmes i browseren på enheden, ligesom mini-guiden, så det
// kræver ingen kolonne.

const readKey = (bookId: string) => `storvify.read.${bookId}`;

function readChapters(bookId: string): number[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(readKey(bookId)) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

function markRead(bookId: string, index: number) {
  try {
    const read = new Set(readChapters(bookId));
    read.add(index);
    localStorage.setItem(readKey(bookId), JSON.stringify([...read]));
  } catch {
    // Lageret kan være spærret (privat vindue). Så huskes det ikke.
  }
}

export function Review() {
  const { id = '' } = useParams();
  const { t } = useI18n();
  const { data: book, isPending, error } = useBook(id);
  const chapters = useBookChapters(id);
  // Indtil brugeren selv åbner eller lukker den (guide er null), åbner den af
  // sig selv, hvis den ikke er set på denne enhed.
  const [guide, setGuide] = useState<boolean | null>(null);

  if (isPending || chapters.isPending) return <LoadingScreen />;
  if (error || chapters.error) return <Navigate to="/" replace />;
  // Før bogen er færdigskrevet, er der intet at læse: bogens indgang viser rejsen.
  if (chapters.data.status !== 'written') return <Navigate to={bookPath(id)} replace />;

  return (
    <FlowPage
      book={book}
      title={t('review.title')}
      action={
        <button
          type="button"
          onClick={() => setGuide(true)}
          aria-label={t('reviewGuide.open')}
          title={t('reviewGuide.open')}
          className="btn border-0 bg-base-200 hover:bg-base-300 btn-circle -mr-1 sv-muted max-sm:size-10 sm:btn-sm"
        >
          <HelpIcon className="size-5" />
        </button>
      }
    >
      <ReviewList id={id} book={book} text={chapters.data} />
      {/* Første gang åbner guiden af sig selv, så man ved, at man skal læse
          og godkende hvert kapitel, før bogen kan godkendes. En låst bog har
          intet at godkende, så dér åbner den kun med ?-knappen. */}
      <ReviewGuide
        open={guide ?? (!chapters.data.locked && !reviewGuideSeen())}
        onClose={() => setGuide(false)}
      />
    </FlowPage>
  );
}

function ReviewList({ id, book, text }: { id: string; book: Book; text: BookChapters }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const approve = useApproveChapters(id);
  // Dialogen, der spørger, før teksten låses.
  const [confirming, setConfirming] = useState(false);
  const { chapters, locked } = text;
  const [read] = useState(() =>
    approvedChapters(
      chapters.map((chapter) => chapter.index),
      locked,
      readChapters(id),
    ),
  );
  const readCount = read.size;
  const pages = chapters.reduce((sum, chapter) => sum + pageCount(chapter.wordCount), 0);
  const readLabel = t('review.readCount', { read: readCount, total: chapters.length });
  // Et ønske, der er i gang eller venter på Behold/Fortryd, skal afgøres før låsen.
  const openRequest = chapters.some(isOpenRequest);
  const allRead = readCount === chapters.length;

  return (
    <>
      {/* Som en indholdsfortegnelse i en bog: én spalte i midten, et kapitel
          pr. linje med tynde streger imellem. */}
      <section className="sv-step-in mx-auto mt-2 flex w-full max-w-3xl flex-1 flex-col">
        {/* Sidens navn står i headeren (sidens h1), og ?-knappen forklarer
            siden. Øverst står, hvor langt man er nået. */}
        <p className="text-[17px] leading-relaxed sv-muted">
          <Spaced>
            {t(chapters.length === 1 ? 'library.chapterCount.one' : 'library.chapterCount.other', {
              count: chapters.length,
            })}
            {t(pages === 1 ? 'review.pages.one' : 'review.pages.other', { count: pages })}
            {readLabel}
          </Spaced>
        </p>
        <progress
          className="sv-progress progress progress-primary mt-3 h-2 w-full"
          value={readCount}
          max={chapters.length}
          aria-label={readLabel}
        />
        {locked && (
          <p className="mt-5 flex items-start gap-3 text-[17px] leading-relaxed sv-muted">
            <LockIcon className="mt-1 size-5 shrink-0" />
            {t('review.locked')}
          </p>
        )}

        <ul className="mt-6 divide-y divide-base-300 lg:mt-10">
          {chapters.map((chapter) => {
            const isRead = read.has(chapter.index);
            return (
              <li key={chapter.index}>
                <Link
                  to={bookPath(id, 'review', chapter.index + 1)}
                  className="group -mx-3 my-1 flex items-center gap-4 rounded-2xl px-3 py-4 transition-colors hover:bg-base-200 focus-visible:bg-base-200 lg:gap-6 lg:py-5"
                >
                  <span
                    className={`sv-display w-8 shrink-0 text-[28px] leading-none lg:w-12 lg:text-[40px] ${
                      isRead ? 'sv-muted' : ''
                    }`}
                  >
                    {chapter.index + 1}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="sv-display text-[20px] leading-snug lg:text-[26px]">
                      {chapter.title}
                    </span>
                    {/* Et ønske, der skrives om eller venter på Behold/Fortryd, står
                        på linjen, så man ved, hvor man skal tage stilling. */}
                    {chapter.request?.status === 'pending' ? (
                      <span className="flex items-center gap-2 text-sm text-primary">
                        <SoundWave playing className="h-3" />
                        {t('review.requestPending')}
                      </span>
                    ) : chapter.request?.status === 'proposed' ? (
                      <span className="text-sm font-medium text-primary">
                        {t('review.requestProposed')}
                      </span>
                    ) : (
                      <span className="text-sm sv-muted">
                        {t(
                          pageCount(chapter.wordCount) === 1
                            ? 'review.pages.one'
                            : 'review.pages.other',
                          { count: pageCount(chapter.wordCount) },
                        )}
                      </span>
                    )}
                  </span>
                  {isRead ? (
                    <span className="flex shrink-0 items-center gap-2 text-sm sv-muted">
                      <span className="max-sm:sr-only">{t('review.read')}</span>
                      <span className="flex size-7 items-center justify-center rounded-full bg-primary text-primary-content">
                        <CheckIcon className="size-4" />
                      </span>
                    </span>
                  ) : (
                    <span className="flex shrink-0 items-center gap-1 text-[15px] font-medium">
                      {t('review.open')}
                      <ChevronRightIcon className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {!locked && (
        <FlowFooter
          // At alle kapitler skal godkendes først, står i hjælpen (?). At
          // teksten låses, siger dialogen, der åbner ved tryk.
          note={openRequest ? t('review.requestOpen') : undefined}
          error={approve.isError && <FormError>{t('review.approveError')}</FormError>}
        >
          <button
            type="button"
            onClick={() => setConfirming(true)}
            disabled={openRequest || !allRead}
            className={FLOW_BUTTON}
          >
            {t('review.approve')}
          </button>
        </FlowFooter>
      )}
      {confirming && (
        <ApproveBookDialog
          pending={approve.isPending}
          // Overblikket erstatter kapitellisten, så tilbage ikke fører til
          // en liste, der er godkendt (#112).
          onApprove={() =>
            approve.mutate(undefined, {
              onSuccess: () => navigate(bookPath(book), { replace: true }),
              onError: () => setConfirming(false),
            })
          }
          onClose={() => setConfirming(false)}
        />
      )}
    </>
  );
}

// Ét kapitel i ro: titlen, afsnittene og en fast bund med en tilbage-pil og
// "Godkend og næste" på samme linje. Kapitlet er godkendt, når brugeren
// trykker på knappen, ikke når siden åbnes. Er teksten låst, eller venter et
// ønske om en ændring, går knappen bare videre.
const MARK_HINT_KEY = 'storvify.markHintSeen';

// Hvor længe musen skal hvile over et afsnit, før vinket ved den kommer frem.
const TIP_DELAY_MS = 700;

// Et lille vink ved musen, når den har hvilet over et afsnit: "Klik for at bede
// om en ændring" (eller lukke). Kun med mus; bevæger man den, forsvinder det.
// Der renderes kun, når vinket vises eller skjules, ikke ved hver bevægelse.
function useRestTip() {
  const [shown, setShown] = useState<{ x: number; y: number; label: string } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const visible = useRef(false);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function hide() {
    window.clearTimeout(timer.current);
    if (visible.current) {
      visible.current = false;
      setShown(null);
    }
  }
  function rest(event: { clientX: number; clientY: number }, label: string) {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    hide();
    const { clientX: x, clientY: y } = event;
    timer.current = window.setTimeout(() => {
      visible.current = true;
      setShown({ x, y, label });
    }, TIP_DELAY_MS);
  }
  return { shown, rest, hide };
}

// Headeren må først gemme sig, når man er rullet så langt ned, og små ryk
// med fingeren får den ikke til at blinke. Som toplinjen på landingssiden.
const HIDE_AFTER = 160;
const MIN_MOVE = 8;

// Så tæt på bunden (px) tæller som at have læst kapitlet til ende.
const END_SLACK = 24;

// Mens man læser: headeren glider væk, når man ruller ned, og kommer igen,
// så snart man ruller op. Læselinjen øverst følger, hvor langt man er; den
// opdateres direkte i DOM'en, så siden ikke renderes ved hver rulning.
// reachedEnd bliver sand, når man har været i bunden af kapitlet (key), og
// først når teksten er hentet (ready), så en tom side ikke tæller.
function useReadingScroll(key: string, ready: boolean) {
  const [headerHidden, setHeaderHidden] = useState(false);
  const [endKey, setEndKey] = useState<string | null>(null);
  const progress = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ready) return;
    let last = window.scrollY;
    function onScroll() {
      const y = window.scrollY;
      const room = document.documentElement.scrollHeight - window.innerHeight;
      const read = room > 0 ? Math.min(1, y / room) : 1;
      if (progress.current) progress.current.style.transform = `scaleX(${read})`;
      if (y >= room - END_SLACK) setEndKey(key);
      if (Math.abs(y - last) < MIN_MOVE) return;
      setHeaderHidden(y > last && y > HIDE_AFTER);
      last = y;
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [key, ready]);

  return { headerHidden, progress, reachedEnd: endKey === key };
}

export function ReviewChapter() {
  const { id = '', number = '' } = useParams();
  const { t } = useI18n();
  const session = useOutletContext<Session>();
  const navigate = useNavigate();
  const { data: book, isPending, error } = useBook(id);
  const chapters = useBookChapters(id);
  const index = Number(number) - 1;
  const chapter = chapters.data?.chapters[index];
  const [guide, setGuide] = useState(false);
  // Det afsnit, brugeren har markeret, og hvad de vil med det (null, til de har
  // valgt). Det hører til kapitlet, så det glemmes, når man går til et andet.
  const [mark, setMark] = useState<{
    key: string;
    paragraphId: string;
    action: ParagraphAction | null;
  } | null>(null);
  const markKey = `${id}:${index}`;
  const marked = mark?.key === markKey ? mark.paragraphId : null;
  // Knappen nederst er trykket for et bestemt afsnit: afsnittene lyser svagt
  // op, og et tryk på ét markerer det.
  const [pickKey, setPickKey] = useState<string | null>(null);
  const picking = pickKey === markKey && marked === null;
  // Vinket "Tryk på et afsnit" står på mobil, til man har markeret et afsnit én gang.
  const [hintSeen, setHintSeen] = useState(() => guideSeen(MARK_HINT_KEY));
  const text = useRef<HTMLDivElement>(null);
  const tip = useRestTip();
  const { headerHidden, progress, reachedEnd } = useReadingScroll(
    `${id}:${index}`,
    !!chapter,
  );
  const setMarked = (paragraphId: string | null) => {
    // Er afsnittet valgt fra "Bed om en ændring" nederst, er valget taget.
    setMark(
      paragraphId === null
        ? null
        : { key: markKey, paragraphId, action: picking ? 'change' : null },
    );
    if (paragraphId === null) return;
    setPickKey(null);
    markGuideSeen(MARK_HINT_KEY);
    setHintSeen(true);
  };
  const choose = (action: ParagraphAction) => setMark((now) => now && { ...now, action });
  const startPicking = () => {
    setPickKey(markKey);
    text.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id, chapter]);

  if (isPending || chapters.isPending) return <LoadingScreen />;
  if (error || chapters.error) return <Navigate to="/" replace />;
  if (!chapter) return <Navigate to={bookPath(id, 'review')} replace />;
  const total = chapters.data.chapters.length;
  // En færdig bog læses fra bogsiden, så vejen tilbage går dertil.
  const back =
    book.progress.stage === 'ready' ? bookPath(book, 'read') : bookPath(book, 'review');
  const approving = !chapters.data.locked && !isOpenRequest(chapter);
  const readToEnd = reachedEnd || readChapters(id).includes(chapter.index);
  const last = index + 1 === total;
  const next = last ? back : bookPath(id, 'review', index + 2);
  const previous = index > 0 ? bookPath(id, 'review', index) : back;
  const request = chapter.request;
  // Et åbent ønske til ét afsnit vises under afsnittet, ikke nederst.
  const inlineRequest =
    !!request?.paragraphId &&
    isOpenRequest(chapter) &&
    chapter.paragraphs.some((p) => p.id === request.paragraphId);
  const requestPanel = (inline: boolean) => (
    <ChapterRequestPanel
      bookId={id}
      index={chapter.index}
      request={request}
      draftKey={draftKey}
      onPick={startPicking}
      inline={inline}
      // Under afsnittet står forslaget lige over, så kun de ord, der er væk, vises.
      quote={chapter.paragraphs.find((p) => p.id === request?.paragraphId)?.text ?? null}
    />
  );
  // Et åbent ønske skal afgøres, før et nyt kan sendes. Klikker man på et
  // andet afsnit, rulles der til det åbne ønske.
  const openRequest = isOpenRequest(chapter);
  const showOpenRequest = () =>
    document.getElementById('open-request')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  // Afsnit kan markeres, når kapitlet er åbent og intet ønske venter.
  const canMark = !chapters.data.locked && !isOpenRequest(chapter);
  const draftKey = {
    userId: session.user.id,
    bookId: book.id,
    topicKey: `chapter-request-${chapter.index}`,
  };
  const proposal = new Map(
    chapter.request?.status === 'proposed'
      ? chapter.request.paragraphs.map((p) => [p.id, p.text])
      : [],
  );

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Hvor man er, står i headerens midte, og ?-knappen åbner samme guide
          som kapitellisten. */}
      <FlowBackBar
        to={back}
        label={t('review.toChapters')}
        width={FLOW_WIDTH}
        title={t('review.chapter', { current: index + 1, total })}
        hidden={headerHidden}
        action={
          <button
            type="button"
            onClick={() => setGuide(true)}
            aria-label={t('reviewGuide.open')}
            title={t('reviewGuide.open')}
            className="btn border-0 bg-base-200 hover:bg-base-300 btn-circle -mr-1 sv-muted max-sm:size-10 sm:btn-sm"
          >
            <HelpIcon className="size-5" />
          </button>
        }
      />
      <ReviewGuide open={guide} onClose={() => setGuide(false)} />
      {/* Hvor langt man er læst i kapitlet: en tynd linje helt øverst, også
          når headeren er gledet væk. */}
      <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-30 h-[3px] lg:h-1.5">
        <div ref={progress} className="h-full origin-left bg-primary" style={{ transform: 'scaleX(0)' }} />
      </div>
      {tip.shown && (
        <span
          aria-hidden
          className="sv-tip pointer-events-none fixed z-30 flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-[13px] font-medium text-primary-content shadow-lg"
          style={{ left: tip.shown.x + 14, top: tip.shown.y + 18 }}
        >
          <PencilIcon className="size-3.5" />
          {tip.shown.label}
        </span>
      )}
      <main className={`mx-auto flex w-full flex-1 flex-col px-4 pt-6 sm:px-8 lg:px-12 lg:pt-10 ${FLOW_WIDTH}`}>
        {/* Teksten står i midten med en læsevenlig linjelængde, så der er
            plads i margenen til blyanten ud for afsnittet. */}
        <div className="mx-auto w-full max-w-3xl">
          <h2 className="sv-display text-[32px] leading-tight lg:text-5xl">{chapter.title}</h2>
          <div ref={text} className="scroll-mt-24">
            {/* Et ønske til hele kapitlet: status står også øverst, ikke kun
                nederst, da vi først ved, hvilke afsnit der ændres, når det er klar. */}
            {request?.status === 'pending' && !request.paragraphId && (
              <p
                role="status"
                className="mt-6 flex items-center gap-2.5 rounded-2xl bg-primary/10 px-4 py-3 text-[17px] text-primary"
              >
                <SoundWave playing className="h-4 shrink-0" />
                {t('request.pending')}
              </p>
            )}
            {canMark && picking ? (
              <div
                role="status"
                className="mt-6 flex items-center gap-3 rounded-2xl bg-primary/10 px-4 py-3 text-[17px] text-primary"
              >
                <PencilIcon className="size-5 shrink-0" />
                <span className="flex-1">{t('request.pickHint')}</span>
                <button
                  type="button"
                  onClick={() => setPickKey(null)}
                  className="btn btn-ghost btn-sm text-[15px] font-medium"
                >
                  {t('request.cancel')}
                </button>
              </div>
            ) : (
              canMark &&
              !hintSeen && (
                // På en computer viser blyanten i margenen det samme.
                <p className="mt-4 flex items-center gap-2 text-[15px] sv-muted lg:hidden">
                  <PencilIcon className="size-4 shrink-0" />
                  {t('request.markHint')}
                </p>
              )
            )}
          </div>
          <div className="mt-8 flex flex-col gap-5 text-[19px] leading-[1.7] lg:text-[21px]">
            {chapter.paragraphs.map((paragraph) => {
              // Et forslag vises i teksten, fremhævet, til brugeren beholder eller fortryder det.
              const proposed = proposal.get(paragraph.id);
              // Gælder ønsket dette afsnit, står status og Behold/Fortryd lige under det.
              const here = request?.paragraphId === paragraph.id;
              if (proposed !== undefined) {
                return (
                  <div key={paragraph.id} className="flex flex-col gap-2">
                    <p className="-mx-3 rounded-2xl border-l-4 border-primary bg-base-200 px-3 py-2">
                      <span className="sr-only">{t('request.changed')} </span>
                      {/* Det ændrede er markeret, så man kan se, hvad der er nyt. */}
                      {wordDiff(paragraph.text, proposed).pieces.map((piece, i) =>
                        piece.changed ? (
                          <mark key={i} className="rounded bg-primary/20 px-0.5 font-semibold text-inherit">
                            {piece.text}
                          </mark>
                        ) : (
                          piece.text
                        ),
                      )}
                    </p>
                    {here && <div id="open-request">{requestPanel(true)}</div>}
                  </div>
                );
              }
              // Mens afsnittet skrives om, glider et lysskær hen over teksten,
              // som stadig kan læses.
              if (here && request?.status === 'pending') {
                return (
                  <div key={paragraph.id} className="flex flex-col gap-2">
                    <p className="skeleton skeleton-text sv-rewriting -mx-3 rounded-2xl px-3 py-1">
                      {paragraph.text}
                    </p>
                    <p
                      role="status"
                      className="flex items-center gap-2.5 text-[15px] text-primary"
                    >
                      <SoundWave playing className="h-4" />
                      {t('request.pendingParagraph')}
                    </p>
                  </div>
                );
              }
              if (openRequest) {
                return (
                  <p
                    key={paragraph.id}
                    onClick={() => {
                      tip.hide();
                      if (!window.getSelection()?.toString()) showOpenRequest();
                    }}
                    onMouseMove={(event) => tip.rest(event, t('request.tipDecideFirst'))}
                    onMouseLeave={tip.hide}
                  >
                    {paragraph.text}
                  </p>
                );
              }
              if (!canMark) return <p key={paragraph.id}>{paragraph.text}</p>;
              const isMarked = marked === paragraph.id;
              return (
                <div key={paragraph.id} className="group relative flex flex-col gap-2">
                  {/* Computer: blyanten står i margenen ud for afsnittet, når
                      musen er over det. Mobil: tryk på afsnittet. Knappen er
                      der altid for tastatur og skærmlæser. */}
                  <button
                    type="button"
                    onClick={() => setMarked(isMarked ? null : paragraph.id)}
                    aria-label={t('request.mark')}
                    title={t('request.mark')}
                    aria-pressed={isMarked}
                    className={`btn btn-circle btn-sm absolute top-1.5 -left-14 border-0 bg-primary/10 text-primary transition-opacity duration-150 hover:bg-primary/15 focus-visible:opacity-100 max-lg:sr-only lg:group-hover:opacity-100 ${
                      isMarked ? 'opacity-100' : 'opacity-0'
                    }`}
                  >
                    <PencilIcon className="size-4" />
                  </button>
                  <p
                    // Et tryk eller klik på afsnittet åbner panelet under det, og
                    // et nyt lukker det. Har man markeret tekst med musen, er
                    // det ikke et klik.
                    onClick={() => {
                      tip.hide();
                      if (window.getSelection()?.toString()) return;
                      setMarked(isMarked ? null : paragraph.id);
                    }}
                    onMouseMove={(event) =>
                      tip.rest(event, t(isMarked ? 'request.tipClose' : 'request.tipOpen'))
                    }
                    onMouseLeave={tip.hide}
                    className={`-mx-3 rounded-2xl px-3 py-1 transition-colors duration-150 ${
                      isMarked
                        ? 'bg-primary/10 lg:cursor-pointer'
                        : picking
                          ? 'cursor-pointer bg-primary/5 ring-1 ring-primary/20 hover:bg-primary/10'
                          : 'lg:cursor-pointer lg:group-hover:bg-base-200/70'
                    }`}
                  >
                    {paragraph.text}
                  </p>
                  {isMarked &&
                    (!mark?.action ? (
                      <ParagraphActions onChoose={choose} onClose={() => setMarked(null)} />
                    ) : mark.action === 'report' ? (
                      <ReportPanel
                        bookId={id}
                        index={chapter.index}
                        paragraphId={paragraph.id}
                        onChange={() => choose('change')}
                        onClose={() => setMarked(null)}
                      />
                    ) : (
                      <ChapterRequestPanel
                        bookId={id}
                        index={chapter.index}
                        request={chapter.request}
                        draftKey={draftKey}
                        marked={paragraph}
                        notSaid={mark.action === 'notSaid'}
                        onClose={() => setMarked(null)}
                      />
                    ))}
                </div>
              );
            })}
          </div>
          {/* Nederst: et ønske til hele kapitlet, eller status på et sendt ønske.
              Mens et afsnit er markeret, står panelet under afsnittet i stedet. */}
          {!chapters.data.locked && marked === null && !inlineRequest && (
            <div id={openRequest ? 'open-request' : undefined}>{requestPanel(false)}</div>
          )}
        </div>
        {/* Fast i bunden, så man altid kan komme videre: tilbage som et ikon
            til venstre og næste til højre, på samme linje. */}
        <nav
          aria-label={t('review.chapterNav')}
          className={`sticky bottom-0 -mx-4 mt-12 flex items-center gap-3 bg-base-100 ${FADE_ABOVE} px-4 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:-mx-8 sm:justify-between sm:px-8 lg:-mx-12 lg:px-12`}
        >
          <Link
            to={previous}
            aria-label={index > 0 ? t('review.previous') : t('review.toChapters')}
            title={index > 0 ? t('review.previous') : t('review.toChapters')}
            className="btn btn-circle btn-lg shrink-0 border-0 bg-base-200 hover:bg-base-300"
          >
            <ChevronLeftIcon className="size-6" />
          </Link>
          {approving ? (
            // Et kapitel godkendes først, når man har læst det til ende
            // (læselinjen øverst er fyldt). Er det godkendt før, går det med det samme.
            <button
              type="button"
              disabled={!readToEnd}
              title={readToEnd ? undefined : t('review.readToEnd')}
              onClick={() => {
                markRead(id, chapter.index);
                navigate(next);
              }}
              className="btn btn-primary btn-lg flex-1 text-lg font-medium active:scale-[0.97] sm:flex-none sm:px-10"
            >
              {t(last ? 'review.approveBack' : 'review.approveNext')}
              <ChevronRightIcon className="size-5" />
              {!readToEnd && <span className="sr-only">. {t('review.readToEnd')}</span>}
            </button>
          ) : (
            <Link
              to={next}
              className="btn btn-primary btn-lg flex-1 text-lg font-medium sm:flex-none sm:px-10"
            >
              {t(last ? 'review.toChapters' : 'review.next')}
              <ChevronRightIcon className="size-5" />
            </Link>
          )}
        </nav>
      </main>
    </div>
  );
}

function isOpenRequest(chapter: BookChapters['chapters'][number]): boolean {
  return (
    !!chapter.request &&
    (OPEN_REQUEST_STATUSES as readonly string[]).includes(chapter.request.status)
  );
}
