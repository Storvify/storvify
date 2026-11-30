import {
  useBook,
  useBookAnswers,
  useBookStory,
  useRetryTranscription,
  useSaveTextAnswer,
  useUpdateAnswer,
} from '@storvify/api-client';
import {
  answeredQuestions,
  followUpQueue,
  mainQuestionOf,
  countWords,
  topicEnoughMinutes,
  TOPIC_QUESTIONS,
  topicMinutes,
  type Book, type BookAnswers, type BookStory } from '@storvify/shared';
import type { Session } from '@supabase/supabase-js';
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { Link, Navigate, useBlocker, useNavigate, useOutletContext, useParams } from 'react-router';
import { FormError } from '../../components/ui/form-error';
import { FADE_ABOVE, FLOW_BUTTON, FlowBackBar, FlowFooter, STORY_WIDTH } from '../../components/book/flow';
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CopyIcon,
  ShuffleIcon,
  HelpIcon,
  InfoIcon,
  LockIcon,
  MessageIcon,
  MicIcon,
  MoreIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
  XIcon,
} from '../../components/icons';
import { AnswerMenu, DeleteAnswerDialog, UnsavedDialog, useLongPress } from '../../components/book/answer-actions';
import { SheetHandle, useDragToClose, useMedia } from '../../components/ui/drag-to-close';
import { StartFactsButton } from '../../components/book/start-facts-button';
import { ThreadRow } from '../../components/book/thread-row';
import { AnswersGuide, answersGuideSeen } from '../../components/book/answers-guide';
import { BookProgress, BookStats } from '../../components/book/book-progress';
import { HelpSheet } from '../../components/book/help-sheet';
import { TellMoreCard, TellMoreComposer, type TellMoreAbout } from '../../components/book/tell-more';
import { TopicBar, TopicRing } from '../../components/book/topic-progress';
import { LoadingScreen } from '../../components/ui/splash-screen';
import { useI18n } from '../../i18n/i18n';
import { loadDraft } from '../../lib/answer-draft';
import { answerSource, answerSourceParts, answerWhen } from '../../lib/answer-source';
import { answerMainAsk, ASK_BADGE, askLabel, mainAsk, mainCount, mainQuestions, openMainAsks, type Ask } from '../../lib/question';
import { deleteTextDraft, loadTextDraft, saveTextDraft, type TextDraftKey } from '../../lib/text-draft';
import { bookTotals, hasContent } from '../../lib/book-progress';
import { bookOverviewPath, bookPath } from '../../lib/stages';

type Topic = BookAnswers['topics'][number];

// Gennemgangen af svarene (designet "Gennemgå dine svar", I6). Til venstre
// emnerne i rækkefølge: fortalte emner som kort med "Se og ret", resten
// stiplede med et link til interviewet. Til højre bogens kort med fremskridt
// og "Saml min bog", der først kan trykkes, når alle emner er fortalt. Svarene
// kan rettes, mens bogen er i interviewet; derefter vises de kun.
export function Answers() {
  const { id = '' } = useParams();
  const { t, locale } = useI18n();
  const { data: book, isPending, error } = useBook(id);
  const answers = useBookAnswers(id, locale);
  const story = useBookStory(id, locale);
  // Arket med bogens kort, som procenten ved titlen åbner på mobil.
  const [bookOpen, setBookOpen] = useState(false);
  // Guiden til siden åbner af sig selv første gang, så længe svarene kan rettes.
  // Indtil brugeren selv åbner eller lukker den (guide er null), følger den
  // om svarene kan rettes, og om den er set før.
  const [guide, setGuide] = useState<boolean | null>(null);
  const guideOpen = guide ?? (answers.data?.editable === true && !answersGuideSeen());

  if (isPending || answers.isPending || story.isPending) return <LoadingScreen />;
  if (error || answers.error || story.error) return <Navigate to="/" replace />;
  // Fortæl frit har ingen emner; minderne har deres egen side.
  if (book.flow.includes('memories')) return <Navigate to={`/books/${id}/memories`} replace />;

  const { topics, editable } = answers.data;
  // Bogens tal (lib/book-progress.ts), de samme som i "Overblik". Tidslinjen
  // er kun bordeaux ved fortalte emner og på stregen mellem to af dem, og
  // bjælken viser, hvor fuld bogen er, med et mærke ved "nok til en bog".
  const { filled, told, percent, enough, questions, questionsTotal, words, minutes } = bookTotals(book, topics, story.data.topics);
  const allTold = topics.length > 0 && told === topics.length;
  const gatherTip = t(enough ? 'answers.gatherNote' : allTold ? 'answers.gatherMore' : 'answers.gatherLocked');
  const next = topics.find((_, i) => !filled[i]);
  const ready = book.progress.stage === 'ready';

  return (
    <div className="flex min-h-dvh flex-col">
      <FlowBackBar
        to={ready ? `${bookPath(book)}/read` : bookOverviewPath(book)}
        label={t(ready ? 'book.toBook' : 'book.toOverview')}
        width={STORY_WIDTH}
        // Titlen står i headeren og ?-knappen til højre. Ved titlen står, hvor
        // mange procent af en fuld bog der er fortalt; et tryk åbner bogens
        // kort i et ark. Fra lg står kortet på siden, så procenten skjules.
        title={
          <span className="inline-flex items-center gap-2 align-middle">
            {t('answers.title')}
            <button
              type="button"
              onClick={() => setBookOpen(true)}
              aria-haspopup="dialog"
              aria-label={`${t('answers.book')}: ${t('answers.fill', { percent })}`}
              className="rounded-full bg-primary px-2.5 py-1 text-[13px] leading-none font-bold text-primary-content tabular-nums lg:hidden"
            >
              {t('progress.percent', { percent })}
            </button>
          </span>
        }
        action={
          editable && (
            <button
              type="button"
              onClick={() => setGuide(true)}
              aria-label={t('answersGuide.open')}
              title={t('answersGuide.open')}
              className="btn border-0 bg-base-200 hover:bg-base-300 btn-circle -mr-1 sv-muted max-sm:size-10 sm:btn-sm"
            >
              <HelpIcon className="size-5" />
            </button>
          )
        }
      />
      <main className={`sv-step-in mx-auto w-full flex-1 ${STORY_WIDTH} px-4 pt-6 pb-14 sm:px-8 lg:px-12 lg:pt-10`}>
        {/* Forklaringen står i guiden (?-knappen), så længe svarene kan rettes.
            Er de låst, står det her. */}
        {!editable && (
          <p className="mb-8 max-w-2xl text-[17px] leading-relaxed sv-muted lg:text-lg">
            {t('answers.leadLocked')}
          </p>
        )}

        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-10">
          {/* daisyUI-tidslinje med emnernes numre til venstre, ud for titlen.
              Stregen er mørk, så længe emnerne over den er fortalt. */}
          <ol className="timeline timeline-vertical timeline-compact">
            {topics.map((topic, i) => (
              <TopicRow
                key={topic.key}
                book={book}
                topic={topic}
                goal={topicEnoughMinutes(book.templateId, topics.length, book.extraPages)}
                n={i + 1}
                first={i === 0}
                last={i === topics.length - 1}
                filled={filled[i]!}
                lineAbove={i > 0 && filled[i - 1]! && filled[i]!}
                lineBelow={filled[i]! && filled[i + 1] === true}
                editable={editable}
                followUps={
                  (story.data.topics.find((item) => item.key === topic.key)?.followUps.length ?? 0) > 0
                }
                mains={mainCount(story.data.topics.find((item) => item.key === topic.key))}
              />
            ))}
          </ol>

          {/* "Din bog" står til højre fra lg og under emnerne på tablet: det
              samme lyse kort som i "Overblik", med "Saml min bog" under
              tallene. På mobil åbnes kortet fra procenten ved titlen, og det
              står først under emnerne, når der er nok til en bog, så "Saml min
              bog" kan ses. */}
          <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
            <BookCard
              id={id}
              percent={percent}
              told={told}
              total={topics.length}
              questions={questions}
              questionsTotal={questionsTotal}
              words={words}
              minutes={minutes}
              editable={editable}
              enough={enough}
              gatherTip={gatherTip}
              className={enough ? '' : 'max-sm:hidden'}
            />

            {/* Næste tomme emne, eller runde 2, når alle emner har et svar. */}
            {editable && (next || allTold) && (
              <section className="rounded-3xl border border-base-300 px-6 py-5">
                <h2 className="text-[17px] font-bold">{t('answers.moreTitle')}</h2>
                <p className="mt-1.5 text-[15px] leading-normal sv-muted">
                  {next ? (
                    <>
                      {t('answers.nextTopic')}{' '}
                      <strong className="font-medium text-base-content">{next.title}</strong>
                    </>
                  ) : (
                    t('answers.moreAll')
                  )}
                </p>
                <Link
                  to={`${bookPath(book)}/interview?${next ? `topic=${next.key}` : 'more=1'}`}
                  className="btn border-0 bg-base-200 hover:bg-base-300 mt-3.5 rounded-full font-medium"
                >
                  <MicIcon className="size-4" />
                  {t(next ? 'answers.continue' : 'answers.tellMore')}
                </Link>
              </section>
            )}
          </aside>
        </div>
      </main>
      {editable && <AnswersGuide open={guideOpen}onClose={() => setGuide(false)} />}
      <BookSheet open={bookOpen} onClose={() => setBookOpen(false)} title={t('answers.book')}>
        <BookCard
          id={id}
          percent={percent}
          told={told}
          total={topics.length}
          questions={questions}
          questionsTotal={questionsTotal}
          words={words}
          minutes={minutes}
          editable={editable}
          enough={enough}
          gatherTip={gatherTip}
          tipAsText
        />
      </BookSheet>
    </div>
  );
}

// "Din bog": det lyse kort med, hvor fuld bogen er (BookProgress, som i
// "Overblik"), og "Saml min bog", der først kan trykkes, når der er nok. Tippet
// om, hvad der skal til, står bag ikonet, eller som tekst (`tipAsText`), hvor
// der ikke er en mus at holde over det.
function BookCard({
  id,
  percent,
  told,
  total,
  questions,
  questionsTotal,
  words,
  minutes,
  editable,
  enough,
  gatherTip,
  tipAsText = false,
  className = '',
}: {
  // Bogen i adressen (koden eller uuid'en), som knappen sender med.
  id: string;
  percent: number;
  told: number;
  total: number;
  questions: number;
  questionsTotal: number;
  words: number;
  minutes: number;
  editable: boolean;
  enough: boolean;
  gatherTip: string;
  tipAsText?: boolean;
  className?: string;
}) {
  const { t } = useI18n();
  return (
    <section className={`card border border-base-300 bg-base-200 p-5 ${className}`}>
      {/* Ikonet står i kortets højre kant, så tippet har kortets bredde. */}
      <div className="mb-2 flex min-h-8 items-center justify-between gap-3">
        <h2 className="sv-eyebrow">{t('answers.book')}</h2>
        {editable && !tipAsText && (
          <button
            type="button"
            aria-label={gatherTip}
            data-tip={gatherTip}
            className="tooltip tooltip-left min-[1440px]:tooltip-top -mr-1.5 flex size-8 items-center justify-center rounded-full sv-muted before:w-64 before:max-w-none before:rounded-xl before:px-4 before:py-3 before:text-left before:text-sm before:leading-snug before:whitespace-normal hover:text-base-content focus-visible:text-base-content"
          >
            <InfoIcon className="size-5" />
          </button>
        )}
      </div>
      <BookProgress percent={percent} />
      <BookStats
        told={told}
        topics={total}
        questions={questions}
        questionsTotal={questionsTotal}
        words={words}
        minutes={minutes}
      />
      {editable && tipAsText && <p className="mt-4 text-[15px] leading-snug sv-muted">{gatherTip}</p>}
      {editable && (
        <div className="mt-5 flex flex-col [&_.alert]:mb-3">
          <StartFactsButton
            id={id}
            label="answers.gather"
            disabled={!enough}
            className="btn btn-primary btn-lg w-full rounded-full text-lg font-medium"
          />
        </div>
      )}
    </section>
  );
}

// Et ark med bogens kort: bundark på mobil og dialog midt på skærmen fra sm.
// Escape, klik udenfor, krydset og et træk i håndtaget lukker det.
function BookSheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useDragToClose(() => ref.current?.close());
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog ref={ref} className="modal modal-bottom sm:modal-middle" aria-label={title} onClose={onClose}>
      <motion.div
        {...drag.sheet}
        className="modal-box relative flex max-h-[90dvh] flex-col overflow-y-auto bg-base-100 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:max-w-md"
      >
        {/* Træk ned i håndtaget for at lukke (mobil). */}
        <div {...drag.handle} className="flex justify-center pb-3 pt-1 sm:hidden">
          <SheetHandle />
        </div>
        <button
          type="button"
          onClick={() => ref.current?.close()}
          aria-label={t('guide.close')}
          className="btn btn-circle btn-ghost btn-sm absolute top-9 right-6 z-10 sm:top-6"
        >
          <XIcon className="size-5" />
        </button>
        {children}
      </motion.div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t('guide.close')}</button>
      </form>
    </dialog>
  );
}

// Hele kortet er linket. Pillen til højre er kun et visuelt tegn på det.
const CARD_PILL =
  'btn btn-ghost pointer-events-none shrink-0 gap-1 rounded-full bg-base-200 px-4 font-medium';

// Ét emne i listen: fortalte emner som kort med "Se og ret", resten stiplede.
// Nummeret står i kortet, udfyldt når emnet er fortalt.
function TopicRow({
  book,
  topic,
  goal,
  n,
  first,
  last,
  filled,
  lineAbove,
  lineBelow,
  editable,
  followUps,
  mains,
}: {
  book: Book;
  topic: Topic;
  // Emnets mål i minutter (topicEnoughMinutes).
  goal: number;
  n: number;
  first: boolean;
  last: boolean;
  filled: boolean;
  lineAbove: boolean;
  lineBelow: boolean;
  editable: boolean;
  // Emnet har supplerende spørgsmål, som venter inde bag "Se og ret".
  followUps: boolean;
  // Antallet af emnets hovedspørgsmål (answeredQuestions).
  mains: number;
}) {
  const { t } = useI18n();
  // Kortet til at se og rette står, når der er noget at se eller prøve igen.
  const told = topic.answers.some((answer) => hasContent(answer) || answer.failed);
  const texts = topic.answers.flatMap((answer) => (answer.text === null ? [] : [answer.text]));
  const words = texts.reduce((sum, text) => sum + countWords(text), 0);
  const failed = topic.answers.some((answer) => answer.failed);
  const transcribing = topic.answers.some((answer) => answer.text === null && !answer.failed);
  // Et svar, vi ikke kunne få en historie ud af, da bogen skulle gøres klar.
  const unclear = topic.answers.some((answer) => answer.unclear);
  // Ordtallet venter, til alt er skrevet ned, så det ikke står "0 ord" undervejs.
  const status = failed
    ? t('answers.failedShort')
    : unclear
      ? t('answers.unclearShort')
      : transcribing
        ? t('answers.transcribing')
        : t('answers.words', { count: words });

  return (
    // Den tomme venstrekolonne fjernes, så numrene flugter med siden. Rækken
    // over nummeret har fast højde, så nummeret står ud for titlen, og stregen
    // over det fylder afstanden helt op til forrige emne: ingen huller. På
    // mobil er der ingen tidslinje: nummeret står i kortet, og emnerne står som
    // en almindelig liste.
    <li className="[--timeline-col-start:0] [--timeline-row-start:1.375rem] max-sm:block!">
      {!first && <hr className={`w-[3px] max-sm:hidden ${lineAbove ? 'bg-primary' : 'bg-base-300'}`} />}
      <div className="timeline-middle max-sm:hidden">
        <span
          aria-hidden
          className={
            filled
              ? 'flex size-9 items-center justify-center rounded-full bg-primary text-[15px] font-bold text-primary-content'
              : 'flex size-9 items-center justify-center rounded-full border border-base-300 bg-base-100 text-[15px] font-medium sv-muted'
          }
        >
          {n}
        </span>
      </div>
      <div className={`timeline-end w-full min-w-0 pl-2 sm:pl-3 max-sm:pl-0 ${last ? '' : 'mb-3'}`}>
        {told ? (
          <Link
            to={`${bookPath(book)}/answers/${topic.key}`}
            className="relative flex flex-col gap-3 rounded-3xl border border-base-300 bg-base-200 px-5 py-5 hover:border-base-content/20 focus-visible:border-base-content/20 max-sm:rounded-2xl max-sm:px-4 max-sm:py-4 sm:flex-row sm:items-center sm:gap-6 lg:px-6"
          >
            <div className="min-w-0 flex-1">
              {/* På mobil står nummeret foran titlen, og stregerne og ordene
                  står altid på linjen under den, med pilen yderst til højre.
                  Hele kortet er knappen, og pilen viser det. */}
              <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 max-sm:flex-col max-sm:items-start">
                {/* På mobil står ringen foran titlen: hvor meget af emnet der
                    er fortalt mod målet, med et flueben, når der er nok. */}
                <div className="flex items-start gap-2.5">
                  <span className="-mt-0.5 sm:hidden">
                    <TopicRing
                      n={n}
                      minutes={topicMinutes(topic.answers)}
                      goal={goal}
                      written={topic.answers.every((answer) => answer.kind === 'text')}
                    />
                  </span>
                  <h2 className="text-xl font-bold leading-snug max-sm:text-[17px]">{topic.title}</h2>
                </div>
                {/* Hvor mange af emnets tre spørgsmål der er besvaret, og hvor
                    meget der er fortalt. Et emne kan have både tale og tekst,
                    så der står ikke, hvordan det er fortalt. */}
                {/* På mobil viser ringen, hvor meget der er fortalt, så linjen
                    med streger og ord står kun fra sm. En fejl vises dog altid. */}
                <span
                  className={`flex items-center gap-2.5 text-sm ${failed || unclear ? 'text-error' : 'sv-muted max-sm:hidden'}`}
                >
                  <TopicBar n={n} answered={answeredQuestions(topic.answers, mains)} />
                  {status}
                </span>
              </div>
              {texts.length > 0 && (
                <p className="mt-2 line-clamp-2 text-base leading-relaxed sv-muted max-sm:text-[15px]">{texts.join(' ')}</p>
              )}
              {/* Opfølgende spørgsmål ses først inde på emnet, så kortet siger, at
                  de venter. På mobil står "Se og ret" nederst til højre på samme
                  linje; på desktop står knappen ved ringen til højre. */}
              <div
                className={`flex flex-wrap items-center gap-2 max-sm:mt-3 ${editable && followUps ? 'mt-3' : 'sm:hidden'}`}
              >
                {editable && followUps && (
                  <p className="inline-flex items-center gap-2 rounded-full bg-accent/15 px-3.5 py-1.5 text-[15px] font-medium max-sm:px-3 max-sm:py-1 max-sm:text-[13px]">
                    <MessageIcon className="size-4 shrink-0 text-accent" />
                    <span className="max-sm:hidden">{t('answers.followUpsWaiting')}</span>
                    <span className="sm:hidden">{t('answers.followUpsShort')}</span>
                  </p>
                )}
                <span className={`${CARD_PILL} btn-sm ml-auto sm:hidden`}>
                  {t(editable ? 'answers.open' : 'answers.view')}
                  <ChevronRightIcon className="size-4" />
                </span>
              </div>
            </div>
            {/* Ringen står ved knappen: hvor meget der mangler, og hvor man fortsætter. */}
            <div className="flex shrink-0 items-center gap-3 max-sm:hidden">
              <TopicRing
                n={n}
                minutes={topicMinutes(topic.answers)}
                goal={goal}
                written={topic.answers.every((answer) => answer.kind === 'text')}
              />
              <span className={`${CARD_PILL} max-sm:flex-1`}>
                {t(editable ? 'answers.open' : 'answers.view')}
                <ChevronRightIcon className="size-4" />
              </span>
            </div>
          </Link>
        ) : (
          // Et emne, man ikke er nået til, kan man springe direkte til, mens bogen
          // er i interviewet. Det står stadig stiplet, til det er fortalt.
          <EmptyTopic book={book} topic={topic} editable={editable} />
        )}
      </div>
      {!last && <hr className={`w-[3px] ${lineBelow ? 'bg-primary' : 'bg-base-300'}`} />}
    </li>
  );
}

function EmptyTopic({
  book,
  topic,
  editable,
}: {
  book: Book;
  topic: Topic;
  editable: boolean;
}) {
  const { t } = useI18n();
  // Samme form som de fortalte kort, men uden fyld: emnet venter bare på at
  // blive fortalt. Ringen er tom, og "Begynd" er den samme pille som "Se og ret".
  // På mobil er emner, der ikke er begyndt, hvide kasser, så de skiller sig fra
  // de fortalte kort, og "Ikke fortalt endnu" står under titlen. Pilen viser, at
  // de kan trykkes.
  const card =
    'flex flex-col gap-3 rounded-3xl border border-base-300 px-5 py-4 max-sm:flex-row max-sm:items-center max-sm:gap-3 max-sm:rounded-2xl max-sm:bg-base-100 max-sm:px-4 sm:flex-row sm:items-center sm:gap-6 lg:px-6';
  const body = (
    <>
      {/* På mobil en tom ring foran titlen, som på de fortalte kort. */}
      <span aria-hidden className="size-7 shrink-0 rounded-full border-[2.5px] border-base-300 sm:hidden" />
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3.5 gap-y-1.5 max-sm:flex-col max-sm:items-start max-sm:gap-y-0.5">
        <h2 className="text-xl font-bold leading-snug max-sm:text-[17px]">{topic.title}</h2>
        <span className="text-sm sv-muted sm:ml-auto">{t('answers.empty')}</span>
      </div>
      {editable && <ChevronRightIcon className="size-5 shrink-0 sv-muted sm:hidden" />}
      <div className="flex shrink-0 items-center gap-3 max-sm:hidden">
        <span aria-hidden className="size-7 shrink-0 rounded-full border-[2.5px] border-base-300" />
        {editable && (
          <span className={`${CARD_PILL} max-sm:flex-1`}>
            {t('answers.tell')}
            <ChevronRightIcon className="size-4" />
          </span>
        )}
      </div>
    </>
  );
  if (!editable) return <div className={card}>{body}</div>;
  return (
    <Link
      to={`${bookPath(book)}/interview?topic=${topic.key}`}
      className={`${card} hover:border-base-content/20 focus-visible:border-base-content/20`}
    >
      {body}
    </Link>
  );
}

// Svarene står som én tekst, men hvert afsnit er sit eget felt. Pil ned for
// enden af et felt fortsætter i starten af det næste, og pil op i starten går
// til slutningen af det forrige, som var det ét felt. Første tryk på den sidste
// linje flytter markøren til enden, som browseren selv gør.
function moveBetweenAnswers(event: KeyboardEvent<HTMLTextAreaElement>) {
  if (event.shiftKey || event.altKey || event.metaKey || event.ctrlKey) return;
  const field = event.currentTarget;
  if (field.selectionStart !== field.selectionEnd) return;
  const down = event.key === 'ArrowDown' && field.selectionEnd === field.value.length;
  const up = event.key === 'ArrowUp' && field.selectionStart === 0;
  if (!down && !up) return;
  const fields = [
    ...(field.closest('[data-answers]')?.querySelectorAll('textarea') ?? []),
  ];
  const target = fields[fields.indexOf(field) + (down ? 1 : -1)];
  if (!target) return;
  event.preventDefault();
  target.focus();
  const at = down ? 0 : target.value.length;
  target.setSelectionRange(at, at);
}

// Knappen i bunden, når den står ved siden af en anden på tablet. Den fylder
// resten af rækken i stedet for hele bredden: daisyUI's knapper krymper ikke,
// så fuld bredde ved siden af "Annuller" skubber knappen ud over kanten.
const SIDE_BY_SIDE_BUTTON = `${FLOW_BUTTON} sm:max-lg:flex-1`;

// Emnet har ingen kolonne til højre, så siden er smallere og står i midten:
// teksten i læsebredde (max-w-4xl, 56rem) plus sidernes luft. xl:px-24 som
// STORY_WIDTH, så FlowFooter og tilbage-linjen flugter med indholdet.
const TOPIC_WIDTH = 'max-w-[62rem] xl:max-w-[68rem] xl:px-24';

// Ét emne (designet "Se og ret et svar", I7). Et emne kan have flere svar
// (én række pr. optagelse), men de vises som én tekst med et afsnit pr. svar.
// Hvert afsnit er sit eget felt, og "Gem ændringer" gemmer dem, der er ændret.
// Spørgsmålet, der blev stillet, står øverst i teksten, så man kan se, hvad
// svaret er til.
export function AnswerTopic() {
  const { id = '', topic: key = '' } = useParams();
  const { locale } = useI18n();
  const { data: book, isPending, error } = useBook(id);
  const answers = useBookAnswers(id, locale);
  const story = useBookStory(id, locale);

  if (isPending || answers.isPending || story.isPending) return <LoadingScreen />;
  if (error || answers.error || story.error) return <Navigate to="/" replace />;
  const topic = answers.data.topics.find((item) => item.key === key);
  if (!topic || topic.answers.length === 0) return <Navigate to={`/books/${id}/answers`} replace />;

  // Det næste emne, der er fortalt om, så man kan læse svarene igennem ét for ét.
  const { topics } = answers.data;
  const next = topics.slice(topics.indexOf(topic) + 1).find((item) => item.answers.length > 0);
  const asked = story.data.topics.find((item) => item.key === key);
  return (
    <TopicEditor
      id={id}
      book={book}
      topic={topic}
      asked={asked}
      next={next?.key}
      editable={answers.data.editable}
    />
  );
}

function TopicEditor({
  id,
  book,
  topic,
  asked,
  next,
  editable,
}: {
  // Bogen i adressen (koden eller uuid'en), som siden henter med.
  id: string;
  book: Book;
  topic: Topic;
  asked: BookStory['topics'][number] | undefined;
  next: string | undefined;
  editable: boolean;
}) {
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const update = useUpdateAnswer(book.id);
  const retry = useRetryTranscription(book.id);
  // Kun de felter, der er rettet i. Resten viser svarets tekst, så et nyt
  // svar (fortalt her på siden, eller et lydsvar, der er skrevet ned) kommer
  // med, uden at rettelserne i de andre felter forsvinder.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const draftOf = (answer: Topic['answers'][number]) => drafts[answer.id] ?? answer.text ?? '';
  // Et tømt felt gemmes også: så er afsnittet slettet.
  const changed = topic.answers.filter(
    (answer) => answer.text !== null && draftOf(answer).trim() !== answer.text,
  );

  // "Tilføj mere om emnet": det, der fortælles til lige nu. Så står optagelsen
  // i bunden i stedet for "Gem ændringer".
  const session = useOutletContext<Session>();
  const userId = session.user.id;
  const [about, setAbout] = useState<TellMoreAbout | null>(null);
  const [telling, setTelling] = useState(false);
  // Mikrofonen i trådens felt starter optagelsen med det samme. Tallet tæller
  // trykkene, så optagelsen også starter, når kortet allerede står åbent.
  const [autoStart, setAutoStart] = useState(0);
  // Spørgsmålet, man skriver mere til.
  const [writingTo, setWritingTo] = useState<string | null>(null);
  // Et spørgsmål med svar er foldet sammen, til man åbner det, så der ikke er
  // langt ned til det sidste spørgsmål, når der er fortalt meget. Her står
  // nøglerne (QuestionGroup.key) på dem, der er åbne. Indtil brugeren selv
  // åbner eller lukker et (null), står det første spørgsmål med svar åbent,
  // så siden ikke starter med en lukket kasse.
  const [openedState, setOpened] = useState<string[] | null>(null);
  const changeOpened = (change: (keys: string[]) => string[]) => setOpened((keys) => change(keys ?? opened));
  const show = (key: string) => changeOpened((keys) => (keys.includes(key) ? keys : [...keys, key]));
  // Hvor mange gange "Et andet spørgsmål" er trykket: køen af nye spørgsmål
  // drejes så mange pladser.
  const [skip, setSkip] = useState(0);
  // En optagelse, der ikke blev gemt, ligger som kladde på enheden og hentes
  // ind i interviewet. Ligger der en til emnet, fortsætter man dér, så en ny
  // optagelse her ikke skriver over den.
  const [hasDraft, setHasDraft] = useState(false);
  useEffect(() => {
    let active = true;
    void loadDraft({ userId, bookId: book.id, topicKey: topic.key }).then((saved) => {
      if (active) setHasDraft(saved !== null);
    });
    return () => {
      active = false;
    };
  }, [userId, book.id, topic.key]);
  function ask(next: TellMoreAbout) {
    if (hasDraft) navigate(`${bookPath(book)}/interview?topic=${topic.key}`);
    else {
      setAbout(next);
      // Spørgsmålet bliver stående åbent, så det nye afsnit kan ses bagefter.
      show(next.question?.id ?? 'main-0');
    }
  }

  // Gemmer de rettede felter. true, når alt er gemt.
  async function persist() {
    try {
      for (const answer of changed) {
        await update.mutateAsync({
          answerId: answer.id,
          input: { text: draftOf(answer).trim() },
        });
      }
      return true;
    } catch {
      // Fejlen vises fra update.isError.
      return false;
    }
  }

  async function save() {
    if (!(await persist())) return;
    leaving.current = true;
    navigate(`${bookPath(book)}/answers`);
  }

  // Rettelser, der ikke er gemt, ligger kun her på siden. Går man fra emnet
  // (tilbage-knappen, browserens tilbage, et link), spørger dialogen først, og
  // lukker eller genindlæser man fanen, spørger browseren. Efter "Gem
  // ændringer" er felterne måske ikke hentet igen endnu, så `leaving` lader
  // den navigation gå igennem.
  const leaving = useRef(false);
  const dirty = editable && changed.length > 0;
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && !leaving.current && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  // Kopier og slet pr. afsnit. Med mus står de ved afsnittet, når musen er
  // over det. Uden mus (telefon, tablet) holdes afsnittet inde, og en menu
  // giver Rediger, Kopier og Slet. Teksten er så ikke et felt, før man
  // vælger Rediger, så et tryk for at rulle ikke åbner tastaturet.
  const touch = useMedia('(hover: none)');
  // Fra tablet står kortet "Nye spørgsmål til dig" øverst, som en opgave. På
  // mobil er siden ét forløb: fremskridt øverst og "Næste spørgsmål" efter
  // teksten.
  const wide = useMedia('(min-width: 768px)');
  // Hjælpearket, som ?-knappen i toppen åbner.
  const [help, setHelp] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [menuFor, setMenuFor] = useState<Topic['answers'][number] | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const removeAnswer = useUpdateAnswer(book.id);

  function copy(answer: Topic['answers'][number]) {
    void navigator.clipboard.writeText(draftOf(answer).trim()).then(() => {
      setCopiedId(answer.id);
      window.setTimeout(() => setCopiedId((current) => (current === answer.id ? null : current)), 1600);
    });
  }

  // Et tomt svar er et slettet afsnit (UpdateAnswerSchema), og det vises ikke mere.
  async function remove(answerId: string) {
    try {
      await removeAnswer.mutateAsync({ answerId, input: { text: '' } });
      setDrafts((prev) => {
        const rest = { ...prev };
        delete rest[answerId];
        return rest;
      });
      setDeleting(null);
    } catch {
      // Fejlen vises i dialogen fra removeAnswer.isError.
    }
  }

  async function retryFailed() {
    try {
      for (const answer of failed) await retry.mutateAsync(answer.id);
    } catch {
      // Fejlen vises fra retry.isError.
    }
  }

  // Tomme svar (en tavs optagelse eller et slettet afsnit) vises ikke, så der
  // ikke står tomme felter midt i teksten.
  const written = topic.answers.filter((answer) => answer.text !== null && answer.text.trim() !== '');
  const failed = topic.answers.filter((answer) => answer.failed);
  const list = `${bookPath(book)}/answers`;

  // Tråden samlet under spørgsmålene: hvert af emnets hovedspørgsmål og hvert
  // opfølgende spørgsmål med de afsnit, der er fortalt til det, ældste først,
  // så det, man tilføjer, lægger sig nederst. Spørgsmålene står i den
  // rækkefølge, de første gang blev besvaret. Hovedspørgsmålene står altid
  // med, også dem uden svar, så man kan fortælle til dem.
  const mains = asked ? mainQuestions(asked, t) : [];
  const shown = topic.answers.filter((answer) => answer.text === null || answer.text.trim() !== '');
  const order = new Map(written.map((answer, n) => [answer.id, n]));
  const groups: QuestionGroup[] = [];
  for (const answer of shown) {
    const main = mainQuestionOf(answer);
    const ask: Ask | null =
      answer.followUp ?? (main === null ? null : answerMainAsk(answer, main, mains[main]?.text ?? ''));
    const key = ask?.id ?? answer.question ?? '';
    let group = groups.find((item) => item.key === key);
    if (!group) {
      group = { key, ask, question: ask?.text || answer.question, answers: [] };
      groups.push(group);
    }
    group.answers.push(answer);
  }
  for (const [i, main] of mains.entries()) {
    if (!groups.some((group) => group.key === `main-${i}`))
      groups.push({ key: `main-${i}`, ask: mainAsk(i, main.text), question: main.text, answers: [] });
  }
  const opened = openedState ?? groups.filter((group) => group.answers.length > 0).slice(0, 1).map((group) => group.key);
  const tellingTo = about === null ? null : (about.question?.id ?? 'main-0');

  // Emnet har tre trin (TOPIC_QUESTIONS). Næste spørgsmål er emnets første
  // hovedspørgsmål uden svar. Når de er besvaret, står de opfølgende i kø:
  // skiftevis uddybende og ny retning, så man får lidt af hvert.
  const answeredCount = answeredQuestions(topic.answers, mainCount(asked));
  const missing = Math.max(0, TOPIC_QUESTIONS - answeredCount);
  const openMains = asked ? openMainAsks(asked, topic.answers, t) : [];
  const pool = (asked?.followUps ?? []).filter(
    (question) => !shown.some((answer) => answer.followUp?.id === question.id),
  );
  const mixed: Ask[] =
    openMains.length > 0
      ? openMains
      : followUpQueue(
          pool,
          shown.flatMap((answer) => (answer.followUp ? [answer.followUp.kind] : [])),
        );
  const turn = mixed.length > 0 ? skip % mixed.length : 0;
  const queue = [...mixed.slice(turn), ...mixed.slice(0, turn)];
  const nextQuestion = queue[0];

  // Et nyt spørgsmål besvares i interviewet, åbnet på netop det spørgsmål.
  // Siden her er til at rette og tilføje til det, der allerede er fortalt.
  const interviewAt = (question: Ask) =>
    `${bookPath(book)}/interview?topic=${topic.key}&${question.kind === 'main' ? `main=${question.main}` : `question=${question.id}`}`;
  function record(question: Ask | null) {
    setWritingTo(null);
    setAutoStart((count) => count + 1);
    ask(question ? { question } : {});
  }

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Emnets titel står i headeren som en creme pille, som emnet i
          interviewets top. På mobil skjules overlinjen også. */}
      <FlowBackBar
        to={list}
        label={t('answers.toAnswers')}
        width={TOPIC_WIDTH}
        title={
          <span className="inline-block max-w-full truncate rounded-full border border-base-300 bg-base-200 px-4 py-1.5 align-middle text-[15px] font-medium">
            {topic.title}
          </span>
        }
        action={
          editable && (
            <button
              type="button"
              onClick={() => setHelp(true)}
              aria-label={t('topicGuide.title')}
              title={t('topicGuide.title')}
              className="btn border-0 bg-base-200 hover:bg-base-300 btn-circle -mr-1 sv-muted max-sm:size-10 sm:btn-sm"
            >
              <HelpIcon className="size-5" />
            </button>
          )
        }
      />
      <main className={`mx-auto flex w-full flex-1 flex-col px-4 pt-6 sm:px-8 lg:px-12 lg:pt-10 ${TOPIC_WIDTH}`}>
        {/* Én kolonne i læsebredde. Fra tablet: først opgaven (de nye
            spørgsmål), så teksten. På mobil: hvor langt emnet er, teksten, og
            under den det næste spørgsmål. */}
        <div className="flex flex-col gap-6">
        {/* Kun når der er nye spørgsmål. Uden dem ville kortet være endnu en
            "Fortæl mere", der gør det samme som knapperne under spørgsmålene. */}
        {editable && wide && openMains.length + pool.length > 0 && (
          <TellMoreCard
            followUps={[...openMains, ...pool]}
            about={about}
            disabled={telling}
            // Et spørgsmål fra kortet åbner interviewet.
            onAsk={(question) => navigate(interviewAt(question))}
          />
        )}
        {/* På mobil står emnets fremskridt og det næste spørgsmål øverst i én
            boks, der er foldet sammen, så teksten stadig er det første, man
            læser. Boksens knapper fører til interviewet. Uden flere spørgsmål
            står kun fremskridtet. */}
        {editable &&
          !wide &&
          (nextQuestion ? (
            tellingTo === null &&
            writingTo === null && (
              <NextQuestion
                question={nextQuestion}
                answered={Math.min(answeredCount, TOPIC_QUESTIONS)}
                extra={missing === 0}
                canSwap={mixed.length > 1}
                onSwap={() => setSkip((count) => count + 1)}
                interview={interviewAt(nextQuestion)}
              />
            )
          ) : (
            <p className="flex items-center gap-2.5 text-[15px] font-medium sv-muted">
              <TopicBar answered={answeredCount} />
              {t('interview.waitingEyebrow', { done: Math.min(answeredCount, TOPIC_QUESTIONS), total: TOPIC_QUESTIONS })}
            </p>
          ))}

        <section className="flex flex-col gap-4 sm:rounded-3xl sm:border sm:border-base-300 sm:bg-base-200 sm:p-7">
          {/* Er svarene låst, står det her. Ellers en kort linje om, hvordan
              man retter, så det ikke kun står i ?-arket: teksten ligner
              almindelig tekst, til man klikker i den. */}
          {editable ? (
            <p className="flex items-center gap-2 text-[15px] sv-muted">
              <PencilIcon className="size-4 shrink-0" />
              {t(touch ? 'answers.editHintTouch' : 'answers.editHint')}
            </p>
          ) : (
            <p className="text-[15px] font-bold">{t('answers.readLabel')}</p>
          )}
          {/* Én tekst som en tråd: hvert afsnit har sit mærke i margenen, der
              viser, om det er indtalt eller skrevet, og hvornår. */}
          <div data-answers className="flex flex-col rounded-xl border border-base-300 bg-base-100 px-4 py-3 sm:px-5">
            {groups.map((group, g) => {
              const writing = editable && writingTo === group.key;
              const telling = tellingTo === group.key;
              // Kun et spørgsmål med svar kan foldes sammen. Det står åbent,
              // mens man skriver eller fortæller til det.
              const collapsible = group.answers.length > 0;
              const open = !collapsible || writing || telling || opened.includes(group.key);
              return (
                // Hvert spørgsmål er sin egen blok, adskilt fra det næste med en
                // streg, så man kan se, hvilke afsnit der hører til hvilket spørgsmål.
                <div
                  key={group.key}
                  className={`${g > 0 ? 'mt-2 border-t border-base-300 pt-5' : 'pt-1'} pb-1`}
                >
                  <QuestionRow
                    question={group.question}
                    line={open && (writing || telling || group.answers.length > 0)}
                    open={collapsible ? open : undefined}
                    onToggle={() =>
                      changeOpened((keys) =>
                        keys.includes(group.key) ? keys.filter((key) => key !== group.key) : [...keys, group.key],
                      )
                    }
                    // Foldet sammen står starten af teksten, så man kan se,
                    // hvad der er fortalt, uden at åbne spørgsmålet.
                    preview={group.answers.map(draftOf).join(' ').trim()}
                    // Foldet sammen står der, hvor meget der er fortalt, eller
                    // at noget venter på at blive skrevet ned.
                    summary={
                      group.answers.some((answer) => answer.failed) ? (
                        <span className="text-error">{t('answers.failedShort')}</span>
                      ) : group.answers.some((answer) => answer.unclear) ? (
                        <span className="text-error">{t('answers.unclearShort')}</span>
                      ) : group.answers.some((answer) => answer.text === null) ? (
                        t('answers.transcribing')
                      ) : (
                        t('answers.words', { count: countWords(group.answers.map(draftOf).join(' ')) })
                      )
                    }
                  />
                  {open && group.answers.map((answer, a) => {
                    // Stregen binder kun spørgsmålet og dets egne afsnit sammen,
                    // og det, man er ved at tilføje under dem.
                    const line = a < group.answers.length - 1 || writing || telling;
                    if (answer.failed) {
                      return (
                        <ThreadRow key={answer.id} kind="voice" line={line}>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 pb-3">
                            <p className="text-[15px] text-error">{t('answers.failed')}</p>
                            <button
                              type="button"
                              onClick={retryFailed}
                              disabled={retry.isPending}
                              className="btn border-0 bg-base-200 hover:bg-base-300 btn-sm rounded-full font-medium"
                            >
                              {retry.isPending && <span className="loading loading-spinner loading-xs" />}
                              {t('answers.retry')}
                            </button>
                            {retry.isError && (
                              <p className="basis-full text-sm sv-muted">{t('answers.retryError')}</p>
                            )}
                          </div>
                        </ThreadRow>
                      );
                    }
                    if (answer.text === null) {
                      return (
                        <ThreadRow key={answer.id} kind="voice" line={line}>
                          <p className="flex items-center gap-2.5 pt-1 pb-3 text-[17px] sv-muted">
                            <span className="loading loading-dots loading-sm" />
                            {t('answers.transcribing')}
                          </p>
                        </ThreadRow>
                      );
                    }
                    // Nummeret er afsnittets plads fra det ældste, så "Afsnit 1"
                    // altid er det første, man fortalte.
                    const n = order.get(answer.id) ?? 0;
                    return (
                      <ThreadRow key={answer.id} kind={answer.kind} line={line}>
                        <AnswerParagraph
                          answer={answer}
                          n={n}
                          value={draftOf(answer)}
                          onChange={(value) => setDrafts((prev) => ({ ...prev, [answer.id]: value }))}
                          editable={editable}
                          touch={touch}
                          editing={editingId === answer.id}
                          copied={copiedId === answer.id}
                          onCopy={() => copy(answer)}
                          onDelete={() => setDeleting(answer.id)}
                          onMenu={() => setMenuFor(answer)}
                        />
                      </ThreadRow>
                    );
                  })}
                  {/* Det, man tilføjer, står under afsnittene, hvor det også
                      lægger sig, når det er gemt. */}
                  {telling && (
                    <ThreadRow kind="voice" line={writing}>
                      <p className="flex items-center gap-2.5 pt-1.5 pb-4 text-[15px] font-medium">
                        <span aria-hidden className="size-2 animate-pulse rounded-full bg-error" />
                        {t('answers.telling')}
                      </p>
                    </ThreadRow>
                  )}
                  {writing && (
                    <AddText
                      id={id}
                      draftKey={{ userId, bookId: book.id, topicKey: topic.key, question: group.ask?.id }}
                      ask={group.ask}
                      onDone={() => setWritingTo(null)}
                    />
                  )}
                  {/* Fortæl mere og Skriv står altid fremme under et åbent
                      spørgsmåls svar, også med mus: en knap, der først kommer
                      frem, når musen er over den, finder man ikke. Man vælger
                      kun én ting ad gangen: ikke mens man skriver eller fortæller. */}
                  {open && editable && writingTo === null && tellingTo === null && (
                    <div className="pt-1 pb-2 pl-11">
                      <QuestionActions
                        quiet={!wide}
                        onRecord={() => record(group.ask)}
                        onWrite={() => setWritingTo(group.key)}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Hvor knapperne til at tilføje mere normalt står: hvorfor svarene er låst. */}
          {!editable && (
            <p className="mt-2 flex items-start gap-3 border-t border-base-300 pt-5 text-[15px] leading-relaxed sv-muted">
              <LockIcon className="mt-0.5 size-5 shrink-0 text-base-content" />
              {t('answers.lockedNote')}
            </p>
          )}

        </section>

        </div>

        {/* Skubber bunden ned, så knapperne står i bunden af skærmen, også ved korte svar. */}
        <div className="flex-1" />

        {/* Låste svar kan kun læses: bunden fører videre til næste emne eller tilbage. */}
        {!editable && (
          <FlowFooter>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:gap-5">
              {next && (
                <Link to={list} className="btn btn-ghost btn-lg text-lg font-medium">
                  {t('answers.toAnswers')}
                </Link>
              )}
              <Link to={next ? `${list}/${next}` : list} className={SIDE_BY_SIDE_BUTTON}>
                {t(next ? 'answers.next' : 'answers.toAnswers')}
                {next && <ChevronRightIcon className="size-5" />}
              </Link>
            </div>
          </FlowFooter>
        )}

        {/* Mens man fortæller mere, står optagelsen i bunden, så man bliver hos sin tekst. */}
        {editable && about && (
          <div
            className={`sticky bottom-0 mt-10 bg-base-100 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] ${FADE_ABOVE}`}
          >
            <TellMoreComposer
              key={autoStart}
              autoStart={autoStart > 0}
              id={id}
              draftKey={{ userId, bookId: book.id, topicKey: topic.key }}
              title={topic.title}
              about={about}
              onBusy={setTelling}
              onClose={() => {
                setAbout(null);
                setAutoStart(0);
              }}
            />
          </div>
        )}

        {/* "Gem ændringer" står kun, når der er rettet noget. Man går tilbage
            med tilbage-knappen i toppen, så der er ingen "Annuller". */}
        {editable && !about && (changed.length > 0 || update.isPending || update.isError) && (
          <FlowFooter error={update.isError && <FormError>{t('answers.saveError')}</FormError>}>
            <button
              type="button"
              onClick={save}
              disabled={changed.length === 0 || update.isPending}
              className={SIDE_BY_SIDE_BUTTON}
            >
              {update.isPending && <span className="loading loading-spinner loading-sm" />}
              {t('answers.save')}
            </button>
          </FlowFooter>
        )}
      </main>

      {editable && (
        <HelpSheet
          open={help}
          onClose={() => setHelp(false)}
          title={t('topicGuide.title')}
          items={[
            {
              key: 'edit',
              icon: <PencilIcon className="size-6" />,
              title: t('topicGuide.edit'),
              text: t(touch ? 'answers.editLabelTouch' : 'answers.editLabel'),
            },
            {
              key: 'questions',
              icon: (
                <span className="flex size-8 items-center justify-center rounded-full bg-accent/15">
                  <MessageIcon className="size-4 text-accent" />
                </span>
              ),
              title: t('topicNext.title'),
              text: t('topicNext.help'),
            },
          ]}
        />
      )}
      {menuFor && (
        <AnswerMenu
          source={answerSourceParts(menuFor, t, locale)}
          editable={editable}
          onEdit={() => {
            setEditingId(menuFor.id);
            setMenuFor(null);
          }}
          onCopy={() => {
            copy(menuFor);
            setMenuFor(null);
          }}
          onDelete={() => {
            setDeleting(menuFor.id);
            setMenuFor(null);
          }}
          onClose={() => setMenuFor(null)}
        />
      )}
      {blocker.state === 'blocked' && (
        <UnsavedDialog
          pending={update.isPending}
          failed={update.isError}
          onSave={() =>
            void persist().then((saved) => {
              if (saved) blocker.proceed();
            })
          }
          onDiscard={() => blocker.proceed()}
          onStay={() => blocker.reset()}
        />
      )}
      {deleting && (
        <DeleteAnswerDialog
          text={(drafts[deleting] ?? topic.answers.find((answer) => answer.id === deleting)?.text ?? '').trim()}
          pending={removeAnswer.isPending}
          failed={removeAnswer.isError}
          onConfirm={() => void remove(deleting)}
          onClose={() => {
            setDeleting(null);
            removeAnswer.reset();
          }}
        />
      )}
    </div>
  );
}

// Ét afsnit i tråden: linjen om, hvordan det blev til, og teksten. Med mus
// står Kopier og Slet i linjens højre side, når musen er over afsnittet (eller
// fokus er i det). Uden mus er teksten almindelig tekst, der holdes inde for
// menuen, og først et felt, når man har valgt Rediger.
function AnswerParagraph({
  answer,
  n,
  value,
  onChange,
  editable,
  touch,
  editing,
  copied,
  onCopy,
  onDelete,
  onMenu,
}: {
  answer: Topic['answers'][number];
  n: number;
  value: string;
  onChange: (value: string) => void;
  editable: boolean;
  touch: boolean;
  editing: boolean;
  copied: boolean;
  onCopy: () => void;
  onDelete: () => void;
  onMenu: () => void;
}) {
  const { t, locale } = useI18n();
  const hold = useLongPress(onMenu);
  const asField = editable && (!touch || editing);
  // Feltet er altid lige så højt som teksten, så et langt svar fylder på
  // siden i stedet for at rulle inde i en lille kasse. field-sizing gør det
  // ikke i Safari, så højden sættes her, også når bredden ændrer sig.
  const field = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = field.current;
    if (!el) return;
    const fit = () => {
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [value, asField]);
  const action =
    'btn btn-ghost btn-sm btn-circle opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100';

  return (
    <div className="group">
      <div className="flex items-start justify-between gap-3">
        <p className="pt-1.5 text-[13px] sv-muted">
          {answerSource(answer, t, locale)}
          {/* Et afsnit, brugeren har rettet, siger det, og hvornår. */}
          {answer.editedAt && (
            <>
              {' · '}
              <span className="font-medium text-base-content">
                {t('answers.updated', { when: answerWhen(answer.editedAt, t, locale) })}
              </span>
            </>
          )}
          {answer.unclear && (
            <>
              {' · '}
              <span className="font-medium text-error">{t('answers.unclear')}</span>
            </>
          )}
          {copied && (
            <span role="status" className="font-medium text-base-content">
              {' · '}
              {t('answers.copied')}
            </span>
          )}
        </p>
        {!touch && (
          <div className="-mr-2 flex shrink-0 items-center">
            <button
              type="button"
              onClick={onCopy}
              aria-label={t('answers.copy', { n: n + 1 })}
              data-tip={t(copied ? 'answers.copied' : 'answers.copyShort')}
              className={`tooltip ${action} ${copied ? 'opacity-100' : ''}`}
            >
              {copied ? <CheckIcon className="size-4" /> : <CopyIcon className="size-4" />}
            </button>
            {editable && (
              <button
                type="button"
                onClick={onDelete}
                aria-label={t('answers.delete', { n: n + 1 })}
                data-tip={t('answers.deleteShort')}
                className={`tooltip ${action} hover:text-error`}
              >
                <TrashIcon className="size-4" />
              </button>
            )}
          </div>
        )}
        {/* Uden mus åbner de tre prikker den samme menu som at holde
            afsnittet inde. At holde inde finder man ikke selv, så knappen
            står altid fremme, og det lange tryk er kun en genvej. */}
        {touch && (
          <button
            type="button"
            onClick={onMenu}
            aria-label={t('answers.paragraphMenu', { n: n + 1 })}
            className="btn btn-ghost btn-sm btn-circle -mr-2 -mt-0.5 shrink-0 sv-muted"
          >
            <MoreIcon className="size-5" />
          </button>
        )}
      </div>
      {asField ? (
        <>
          <label htmlFor={`answer-${answer.id}`} className="sr-only">
            {t('answers.answerLabel', { n: n + 1 })}
          </label>
          <textarea
            ref={field}
            id={`answer-${answer.id}`}
            value={value}
            autoFocus={touch && editing}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={moveBetweenAnswers}
            rows={1}
            className="-mx-2 block w-[calc(100%+1rem)] resize-none overflow-hidden rounded-lg bg-transparent px-2 pt-1 pb-3 text-[17px] leading-[1.75] cursor-text hover:bg-base-200/30 focus:bg-base-200/50 focus:outline-none focus-visible:outline-2 focus-visible:outline-base-content/20"
          />
        </>
      ) : (
        <p
          {...(touch ? hold : {})}
          className={`whitespace-pre-wrap pt-1 pb-3 text-[17px] leading-[1.75] ${touch ? 'select-none [-webkit-touch-callout:none]' : ''}`}
        >
          {value}
        </p>
      )}
    </div>
  );
}

// Spørgsmålet, et af emnets hovedspørgsmål eller et opfølgende, og de
// afsnit, der er fortalt til det. ask er null for et opfølgende spørgsmål,
// en ældre api ikke har sendt med.
type QuestionGroup = {
  key: string;
  ask: Ask | null;
  question: string | null;
  answers: Topic['answers'];
};

// Fortæl mere (stemmen, først) eller Skriv til ét spørgsmål. Knapperne står
// altid vandret ved siden af hinanden og krymper ikke, så et langt spørgsmål
// brydes i stedet. `quiet`: begge er diskrete, hvor "Næste spørgsmål" har den
// tydelige mikrofon (mobil).
function QuestionActions({
  onRecord,
  onWrite,
  quiet = false,
}: {
  onRecord: () => void;
  onWrite: () => void;
  quiet?: boolean;
}) {
  const { t } = useI18n();
  return (
    <div className="flex shrink-0 flex-nowrap gap-2">
      <button
        type="button"
        onClick={onRecord}
        className={`btn btn-sm whitespace-nowrap rounded-full px-4 font-medium ${quiet ? 'border-0 bg-base-200 hover:bg-base-300' : 'btn-accent'}`}
      >
        <MicIcon className="size-4" />
        {t('answers.tellMore')}
      </button>
      <button
        type="button"
        onClick={onWrite}
        className="btn border-0 bg-base-200 hover:bg-base-300 btn-sm whitespace-nowrap rounded-full px-4 font-medium"
      >
        <PencilIcon className="size-4" />
        {t('answers.write')}
      </button>
    </div>
  );
}

// Spørgsmålet over sine afsnit. Herfra fortæller man mere til netop det
// spørgsmål med Fortæl mere og Skriv, der står under afsnittene (TopicEditor).
// Har spørgsmålet svar (`open` er sat), folder et tryk på spørgsmålet eller
// pilen afsnittene ud og sammen, og `summary` står under spørgsmålet, mens det
// er foldet sammen.
function QuestionRow({
  question,
  line,
  open,
  onToggle,
  summary,
  preview,
}: {
  question: string | null;
  line: boolean;
  open: boolean | undefined;
  onToggle: () => void;
  summary: ReactNode;
  preview: string;
}) {
  const { t } = useI18n();
  const title = question ?? t('answers.tellMore');
  return (
    <ThreadRow kind="question" line={line}>
      <div className="flex items-start justify-between gap-4 pt-1 pb-3">
        <h3 className="min-w-0 flex-1 text-[17px] font-bold leading-snug">
          {open === undefined ? (
            title
          ) : (
            <button type="button" onClick={onToggle} aria-expanded={open} className="block w-full cursor-pointer text-left">
              {title}
              {!open && preview && (
                <span className="mt-1.5 line-clamp-2 text-[15px] leading-relaxed font-normal sv-muted">{preview}</span>
              )}
              {!open && <span className="mt-1 block text-[13px] font-normal sv-muted">{summary}</span>}
            </button>
          )}
        </h3>
        {/* Pilen er den samme knap som spørgsmålet, til musen; skærmlæser og
            tastatur bruger spørgsmålet. */}
        {open !== undefined && (
          <button
            type="button"
            onClick={onToggle}
            tabIndex={-1}
            aria-hidden
            className="btn btn-ghost btn-sm btn-circle -mr-2 shrink-0"
          >
            <ChevronDownIcon className={`size-5 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        )}
      </div>
    </ThreadRow>
  );
}

// Emnets fremskridt og det næste spørgsmål i én boks øverst på mobil. Foldet
// sammen viser den stregerne for emnets tre spørgsmål, hvor mange der er
// besvaret, og det næste spørgsmål på én linje. Foldet ud står spørgsmålet med,
// hvilken slags det er (uddybning eller et nyt spor), og de to måder at svare
// på, stemmen først. Begge fører til interviewet på netop det spørgsmål, for
// nye spørgsmål besvares dér. "Et andet spørgsmål" bytter til det næste i køen. Har
// emnet allerede sine tre svar (`extra`), er spørgsmålet et tilbud om at
// fortælle mere.
function NextQuestion({
  question,
  answered,
  extra,
  canSwap,
  onSwap,
  interview,
}: {
  question: Ask;
  answered: number;
  extra: boolean;
  canSwap: boolean;
  onSwap: () => void;
  // Interviewet åbnet på netop det spørgsmål; "Skriv" lægger write=1 til.
  interview: string;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <section
      aria-labelledby="next-question-title"
      className="rounded-2xl border border-accent/40 bg-accent/10 px-4 py-3"
    >
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls="next-question-body"
        className="block w-full text-left"
      >
        <span className="flex items-center gap-2.5 text-[15px] font-medium">
          <TopicBar answered={answered} />
          {t('interview.waitingEyebrow', { done: answered, total: TOPIC_QUESTIONS })}
          <ChevronDownIcon className={`ml-auto size-5 shrink-0 sv-muted transition-transform ${open ? 'rotate-180' : ''}`} />
        </span>
        {!open && (
          <span className="mt-1.5 block truncate text-[15px]">
            <span className="sv-muted">{t('topicNext.label')} </span>
            {question.text}
          </span>
        )}
      </button>
      <div id="next-question-body" className={open ? 'mt-4 border-t border-accent/30 pt-4' : 'hidden'}>
      <div className="flex items-center justify-between gap-3">
        <h2 id="next-question-title" className="sv-eyebrow">
          {t(extra ? 'topicNext.extra' : 'topicNext.title')}
        </h2>
        {canSwap && (
          <button
            type="button"
            onClick={onSwap}
            aria-label={t('interview.swap')}
            title={t('interview.swap')}
            className="btn btn-circle btn-ghost btn-sm -mr-2"
          >
            <ShuffleIcon className="size-4" />
          </button>
        )}
      </div>
      {/* Spørgsmålet toner ind, når man bytter, så man kan se, at det er et nyt. */}
      <div key={question.id} className="sv-step-in mt-3">
        <span className={`badge badge-soft font-bold ${ASK_BADGE[question.kind]}`}>
          {askLabel(question, t)}
        </span>
        <p className="mt-2 text-xl font-bold leading-snug">{question.text}</p>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link to={interview} className="btn btn-accent rounded-full px-5 font-medium">
          <MicIcon className="size-5" />
          {t('topicNext.answer')}
        </Link>
        <Link to={`${interview}&write=1`} className="btn border-0 bg-base-200 hover:bg-base-300 rounded-full px-5 font-medium">
          <PencilIcon className="size-4" />
          {t('answers.write')}
        </Link>
      </div>
      </div>
    </section>
  );
}

// Feltet under et spørgsmåls afsnit, når man har valgt Skriv. Et skrevet afsnit
// gemmes som et nyt svar til spørgsmålet med det samme og lægger sig nederst,
// hvor feltet stod, og så lukker feltet. Teksten ligger som kladde under spørgsmålet
// (lib/text-draft.ts), den samme som i interviewets skrivefelt, så den står
// der igen, næste gang man vælger Skriv.
function AddText({
  id,
  draftKey,
  ask,
  onDone,
}: {
  id: string;
  draftKey: TextDraftKey;
  // Spørgsmålet, afsnittet svarer på.
  ask: Ask | null;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const saveText = useSaveTextAnswer(id);
  const [text, setText] = useState(() => loadTextDraft(draftKey));
  return (
    <ThreadRow kind="text">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          saveText.mutate(
            {
              topicKey: draftKey.topicKey,
              text,
              followUpId: ask && ask.kind !== 'main' ? ask.id : undefined,
              questionIndex: ask?.kind === 'main' ? ask.main : undefined,
              reserveQuestionId: ask?.kind === 'main' ? ask.reserveId : undefined,
            },
            {
              onSuccess: () => {
                deleteTextDraft(draftKey);
                setText('');
                onDone();
              },
            },
          );
        }}
        className="flex flex-col gap-2 pt-0.5 pb-4"
      >
        <label htmlFor="add-text" className="sr-only">
          {t('interview.answerLabel')}
        </label>
        <textarea
          id="add-text"
          rows={3}
          autoFocus
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            saveTextDraft(draftKey, event.target.value);
          }}
          placeholder={t('interview.answerPlaceholder')}
          className="textarea min-h-0 w-full resize-none rounded-xl bg-base-200/50 px-3 py-2 text-[17px] leading-relaxed [field-sizing:content]"
        />
        {saveText.isError && <p className="text-sm text-error">{t('interview.saveError')}</p>}
        <div className="flex justify-end gap-2">
          {/* Lukker feltet, men teksten bliver liggende som kladde. Ikke mens
              der gemmes: lukkes feltet dér, slettes kladden ikke bagefter. */}
          <button
            type="button"
            onClick={onDone}
            disabled={saveText.isPending}
            className="btn btn-ghost rounded-full font-medium"
          >
            {t('answers.cancel')}
          </button>
          {/* Teksten sættes ind i tråden, den sendes ikke til nogen: derfor
              "Tilføj" med et plus og ikke en send-knap. */}
          <button
            type="submit"
            disabled={!text.trim() || saveText.isPending}
            className="btn btn-primary gap-1.5 rounded-full px-5 font-medium"
          >
            {saveText.isPending ? (
              <span className="loading loading-spinner loading-sm" />
            ) : (
              <PlusIcon className="size-5" />
            )}
            {t('interview.toldAdd')}
          </button>
        </div>
      </form>
    </ThreadRow>
  );
}
