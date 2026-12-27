import {
  queryKeys,
  useBook,
  useBookAnswers,
  useBookAudio,
  useBookFacts,
  useBookLiveUpdates,
  useBookOutline,
  useBookStory,
  useRetryOutline,
} from '@storvify/api-client';
import {
  answersEditable,
  answeredQuestions,
  bookPages,
  BookTemplateIdSchema,
  bookTotals,
  mainCount,
  TOPIC_QUESTIONS,
  type Book,
  type BookAnswers,
  type BookStory,
} from '@storvify/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import {
  BookScene,
  FADE_ABOVE,
  FlowBackBar,
  STORY_WIDTH,
  WaitingProgress,
} from '../../components/book/flow';
import {
  AlertIcon,
  BookOpenIcon,
  CheckIcon,
  ChevronRightIcon,
  HelpIcon,
  ListIcon,
  LockIcon,
  MessageIcon,
  MicIcon,
  PencilIcon,
  PlusIcon,
  RetryIcon,
} from '../../components/icons';
import { BlockedAudioCard } from '../../components/book/blocked-audio';
import { BookCover } from '../../components/book/book-cover';
import { BookProgress } from '../../components/book/book-progress';
import { PaidDialog } from '../../components/book/paid-dialog';
import { StoryGuide } from '../../components/book/story-guide';
import { StartFactsButton } from '../../components/book/start-facts-button';
import { TopicBar, TopicMark } from '../../components/book/topic-progress';
import { FormError } from '../../components/ui/form-error';
import { LoadingScreen } from '../../components/ui/splash-screen';
import { useI18n } from '../../i18n/i18n';
import { useSession } from '../../lib/use-session';
import { bookPath } from '../../lib/paths';

// Storyflowet efter opsætningen (docs/STORY_FLOW.md), designet "Din historie" (vises som "Overblik").
// Til venstre hvor langt interviewet er og knappen videre; til højre en lodret
// tidslinje over hele bogens rejse, hvor interviewets emner ligger i det
// aktuelle trin. På mobil står de under hinanden. Knappen går til interviewet
// (pages/book/interview.tsx).
export function Story() {
  const { id = '' } = useParams();
  const session = useSession();
  if (!session) return null;
  return <StoryOverview id={id} />;
}

function StoryOverview({ id }: { id: string }) {
  const { t, locale } = useI18n();
  const { data: book, isPending, error } = useBook(id);
  const story = useBookStory(id, locale);
  // Svarene giver, hvor meget der er fortalt under hvert emne (stregerne i rejsen).
  const answers = useBookAnswers(id, locale);
  // Procenten og stregerne følger med, når der kommer indhold ind et andet sted fra.
  useBookLiveUpdates(id);
  // Hjælpearket, som ?-knappen i toppen åbner.
  const [guide, setGuide] = useState(false);
  // Tilbage fra Stripe (via smagsprøven): takken står oven på overblikket.
  const [params, setParams] = useSearchParams();
  const returned = params.get('paid') === '1';
  // Venter man her, mens vi samler fakta eller skriver kapitel 1, går man
  // selv videre til faktatjekket eller smagsprøven, når den er klar. Åbner
  // man bogen senere, bliver man her.
  const navigate = useNavigate();
  const stage = book?.progress.stage;
  const actor = book?.progress.actor;
  const [waitedFor, setWaitedFor] = useState<'facts' | 'sample' | null>(null);
  // Kapitlerne lægges, før kapitel 1 skrives; det er samme ventetid.
  const waiting =
    stage === 'outline'
      ? 'sample'
      : (stage === 'facts' || stage === 'sample') && actor === 'storvify'
        ? stage
        : null;
  if (waiting && waiting !== waitedFor) setWaitedFor(waiting);
  useEffect(() => {
    if (stage !== 'facts' && stage !== 'sample') return;
    if (actor !== 'storvify' && waitedFor === stage && book) {
      navigate(bookPath(book, stage), { replace: true });
    }
  }, [stage, actor, waitedFor, book, navigate]);

  if (isPending || story.isPending) return <LoadingScreen />;
  if (error || story.error) return <Navigate to="/" replace />;
  // Fortæl frit har ingen emner; mens der fortælles, hører bogen til sine minder.
  // En færdig bog viser ikke sin konstruktion igen.
  if (book.setupStep || book.progress.stage === 'memories' || book.progress.stage === 'ready') {
    return <Navigate to={bookPath(id)} replace />;
  }

  const { topics, answerCount } = story.data;
  const done = topics.filter((topic) => topic.status === 'done').length;
  // Bogens tal (lib/book-progress.ts), de samme som i "Dine svar". De kommer
  // fra svarene, så kortet viser dem, når svarene er hentet.
  const totals = answers.data ? bookTotals(book, answers.data.topics, topics) : null;
  const templateId = BookTemplateIdSchema.safeParse(book.templateId).data;
  // Bogtypen står over titlen, medmindre bogen stadig hedder det samme som typen.
  const typeName = templateId ? t(`bookType.${templateId}.title`) : null;
  const showType = typeName !== null && typeName !== book.title;
  // Knappen hører til interviewet. Bagefter viser siden kun rejsen.
  const telling = book.progress.stage === 'interview';
  // Kapitel 1 til smagsprøven skrives (betalingsmuren, docs/DOMAIN.md).
  const writingSample = book.progress.stage === 'sample' && book.progress.actor === 'storvify';
  // Vi lægger kapitlerne og skriver kapitel 1. Ventetiden står her i
  // overblikket, ikke på en side for sig.
  const drafting = book.progress.stage === 'outline' || writingSample;
  // Vi læser svarene og samler fakta (story bible). Ventetiden står her.
  const extracting = book.progress.stage === 'facts' && book.progress.actor === 'storvify';
  // Mens vi læser svarene, eller kapitel 1 eller bogen skrives, står scenen
  // med bogen i kortets sted.
  const scene = extracting || drafting || book.progress.stage === 'writing';
  // Der er fortalt nok til en bog (enoughForBook): næste skridt er at gøre
  // klar til bogen (fakta).
  const ready = telling && story.data.enough;
  // Det emne, interviewet fortsætter med: det første uden svar (pages/book/interview.tsx).
  const nextTopic = telling ? topics.find((topic) => topic.status !== 'done') : undefined;
  // Alle emner har et svar, men der mangler lidt: runde 2 i interviewet.
  const needMore = telling && !ready && topics.length > 0 && done === topics.length;
  const next = telling ? null : nextStep(book);

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Titlen står i headeren, og ?-knappen forklarer siden, så bogens kort er
          det første på siden. */}
      <FlowBackBar
        to="/"
        label={t('nav.toLibrary')}
        short={t('nav.library')}
        width={STORY_WIDTH}
        title={t('story.title')}
        action={
          <button
            type="button"
            onClick={() => setGuide(true)}
            aria-label={t('storyGuide.open')}
            title={t('storyGuide.open')}
            className="btn border-0 bg-base-200 hover:bg-base-300 btn-circle -mr-1 sv-muted max-sm:size-10 sm:btn-sm"
          >
            <HelpIcon className="size-5" />
          </button>
        }
      />
      <main
        className={`mx-auto grid w-full flex-1 gap-10 ${STORY_WIDTH} px-4 pt-6 max-lg:grid-rows-[auto_1fr] sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16 lg:px-12 lg:py-12`}
      >
        <div className="flex flex-col lg:sticky lg:top-24 lg:self-start">
          {telling && <UnclearNotice book={book} topics={answers.data?.topics ?? []} />}
          {/* Mens vi arbejder, står scenen. Efter interviewet holder vi os til
              bogen: omslaget, uden procent og uden vej tilbage til svarene.
              Under interviewet står kortet, hvor bogtypen er overlinje, og
              bogens egen titel er overskrift. */}
          {scene ? (
            <WritingScene id={id} fallback={topics.map((topic) => topic.title)} />
          ) : !telling ? (
            <>
              <BookCover title={book.title} cover={book.coverColor} />
              <BookStats chapters={book.chapters.total} totals={totals} />
            </>
          ) : (
            <section className="card border border-base-300 bg-base-200">
              <div className="card-body gap-0 p-5">
                {showType && <p className="sv-eyebrow">{typeName}</p>}
                <div
                  className={
                    showType
                      ? 'mt-1 flex items-baseline justify-between gap-3'
                      : 'flex items-baseline justify-between gap-3'
                  }
                >
                  <h2 className="text-xl font-bold leading-snug [overflow-wrap:anywhere]">
                    {book.title}
                  </h2>
                </div>
                {/* Hvor fuld bogen er, med mærket ved "nok til en bog". Emner,
                  spørgsmål, ord og minutter står i "Dine svar". */}
                {totals && (
                  <div className="mt-4">
                    <BookProgress percent={totals.percent} />
                  </div>
                )}
                {nextTopic && (
                  <>
                    <p className="sv-eyebrow mt-2 border-t border-base-300 pt-4">
                      {t('story.nextTopic')}
                    </p>
                    <p className="mt-1 text-lg font-bold leading-snug">{nextTopic.title}</p>
                  </>
                )}
                {needMore && (
                  <>
                    <p className="sv-eyebrow mt-2 border-t border-base-300 pt-4">
                      {t('story.moreStep')}
                    </p>
                    <p className="mt-1 text-lg font-bold leading-snug">{t('story.moreNeeded')}</p>
                  </>
                )}
              </div>
            </section>
          )}

          {/* Mobil og tablet: svarene under kortet, og knappen videre står fast
              nederst. Desktop: knappen videre og svarene side om side. */}
          {/* Svarene kan kun ses under interviewet. */}
          {answerCount > 0 && telling && (
            <AnswersButton book={book} className="mt-4 w-full lg:hidden" />
          )}

          {drafting && <DraftingFailed book={book} />}

          {telling && (
            // Side om side kun, når kolonnen har plads til begge knapper på én linje.
            <div className="@container mt-6 hidden flex-col gap-2.5 lg:flex">
              <ActionNote answerCount={answerCount} />
              <div className="flex flex-col gap-3 @lg:flex-row @lg:flex-wrap @lg:items-start">
                <div className="flex flex-col gap-2.5 @lg:[&>.btn]:w-auto @lg:[&>.btn]:px-8">
                  <StartButton id={id} answerCount={answerCount} ready={ready} more={needMore} />
                </div>
                {answerCount > 0 && <AnswersButton book={book} className="w-full @lg:w-auto" />}
              </div>
            </div>
          )}
        </div>

        <section aria-labelledby="rejsen" className="flex flex-col">
          <h2 id="rejsen" className="text-[22px] font-bold leading-tight">
            {t('journey.title')}
          </h2>
          <Journey
            book={book}
            topics={topics}
            nextKey={nextTopic?.key}
            editable={story.data.editable}
            enough={story.data.enough}
            full={story.data.full}
            answerTopics={answers.data?.topics ?? []}
          />
        </section>

        {/* På mobil og tablet står knappen videre fast nederst, så den kan nås
            fra hele tidslinjen: interviewet, eller det næste skridt bagefter. */}
        {(telling || next) && (
          <div
            className={`sticky bottom-0 -mx-4 flex flex-col gap-2.5 bg-base-100 px-4 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:-mx-8 sm:px-8 lg:hidden ${FADE_ABOVE}`}
          >
            {next ? (
              <NextStepButton step={next} className="w-full" />
            ) : (
              <>
                <ActionNote answerCount={answerCount} />
                <StartButton id={id} answerCount={answerCount} ready={ready} more={needMore} />
              </>
            )}
          </div>
        )}
      </main>
      <StoryGuide open={guide} onClose={() => setGuide(false)} />
      {returned && <PaidDialog id={id} onClose={() => setParams({}, { replace: true })} />}
    </div>
  );
}

function StartButton({
  id,
  answerCount,
  ready,
  more,
}: {
  id: string;
  answerCount: number;
  ready: boolean;
  // Alle emner har et svar, men der er ikke nok endnu: knappen åbner runde 2.
  more: boolean;
}) {
  const { t } = useI18n();
  if (ready) return <StartFactsButton id={id} />;
  return (
    <Link
      to={`${bookPath(id, 'interview')}${more ? '?more=1' : ''}`}
      className="btn btn-primary btn-lg w-full text-lg font-medium"
    >
      {t(more ? 'story.tellMore' : answerCount > 0 ? 'story.continue' : 'story.start')}
    </Link>
  );
}

// Noten over knappen videre, så knappen står nederst. Den står kun, før det første svar: derefter har
// man selv set, at svarene bliver gemt.
function ActionNote({ answerCount }: { answerCount: number }) {
  const { t } = useI18n();
  if (answerCount > 0) return null;
  return <p className="text-center text-[15px] sv-muted lg:text-left">{t('story.note')}</p>;
}

function AnswersButton({ book, className }: { book: Book; className: string }) {
  const { t } = useI18n();
  return (
    <Link
      to={bookPath(book, 'answers')}
      className={`btn border-0 bg-base-200 hover:bg-base-300 btn-lg text-[17px] font-medium ${className}`}
    >
      {answersEditable(book) && <PencilIcon className="size-5" />}
      {t(answersEditable(book) ? 'story.editAnswers' : 'story.seeAnswers')}
    </Link>
  );
}

// Knappen ved det aktuelle trin i rejsen er rolig og kort. Den tydelige knap
// videre står i bunden på mobil og tablet og i venstre kolonne på desktop
// (NextStepButton), så næste skridt altid er det samme sted.
const JOURNEY_BUTTON =
  'btn border-0 bg-base-200 hover:bg-base-300 mt-3 gap-1.5 rounded-full px-5 text-[15px] font-medium';

// Det næste skridt efter interviewet, når brugeren selv skal gøre noget. Null,
// mens Storvify arbejder (fx skriver smagsprøven).
function nextStep(
  book: Book,
): { to: string; label: 'journey.checkFacts' | 'journey.readBook' | 'journey.hearSample' } | null {
  const { stage, actor } = book.progress;
  if (stage === 'facts' && actor !== 'storvify')
    return { to: bookPath(book, 'facts'), label: 'journey.checkFacts' };
  if (stage === 'review') return { to: bookPath(book, 'review'), label: 'journey.readBook' };
  if (stage === 'sample' && actor !== 'storvify')
    return { to: bookPath(book, 'sample'), label: 'journey.hearSample' };
  return null;
}

// Tal om bogen under omslaget, når interviewet er slut. Et tal vises kun,
// når der er noget at vise (kapitlerne fx først, når de er lagt).
function BookStats({
  chapters,
  totals,
}: {
  chapters: number;
  totals: { told: number; minutes: number } | null;
}) {
  const { t } = useI18n();
  const stats = [
    chapters > 0 && { icon: ListIcon, text: t('story.stats.chapters', { count: chapters }) },
    totals &&
      totals.told > 0 && {
        icon: MessageIcon,
        text: t('story.stats.topics', { count: totals.told }),
      },
    totals &&
      totals.minutes > 0 && {
        icon: MicIcon,
        text: t('story.stats.minutes', { minutes: totals.minutes }),
      },
  ].filter((stat) => !!stat);
  if (stats.length === 0) return null;
  return (
    <ul className="mt-4 flex flex-wrap gap-2 lg:mt-5 lg:gap-3">
      {stats.map(({ icon: Icon, text }) => (
        <li
          key={text}
          className="flex items-center gap-1.5 rounded-full bg-base-200 px-3 py-1.5 text-sm lg:gap-2 lg:px-4 lg:py-2 lg:text-base"
        >
          <Icon className="size-4 sv-muted lg:size-5" />
          {text}
        </li>
      ))}
    </ul>
  );
}

function NextStepButton({
  step,
  className,
}: {
  step: { to: string; label: 'journey.checkFacts' | 'journey.readBook' | 'journey.hearSample' };
  className: string;
}) {
  const { t } = useI18n();
  return (
    <Link to={step.to} className={`btn btn-primary btn-lg text-lg font-medium ${className}`}>
      {t('story.next')}: {t(step.label)}
      <ChevronRightIcon className="size-5" />
    </Link>
  );
}

type StageState = 'done' | 'current' | 'upcoming';

// Rejsen, som brugeren ser den. Backendens trin samles: dispositionen, kapitel
// 1 og smagsprøven er ét trin, der arbejder, mens vi skriver, og venter på
// brugeren, når kapitel 1 er klar. Efter købet er der to: gennemlæsningen
// (vi skriver resten, så læser og godkender brugeren) og oplæsningen.
type JourneyStep = 'setup' | 'interview' | 'memories' | 'facts' | 'sample' | 'review' | 'voicing';

function journeySteps(book: Book): JourneyStep[] {
  const told = book.flow.filter(
    (stage): stage is 'setup' | 'interview' | 'memories' | 'facts' =>
      stage === 'setup' || stage === 'interview' || stage === 'memories' || stage === 'facts',
  );
  return [...told, 'sample', 'review', 'voicing'];
}

function currentJourneyStep(book: Book): JourneyStep | null {
  const { stage } = book.progress;
  if (stage === 'outline') return 'sample';
  if (stage === 'writing') return 'review';
  if (stage === 'ready' || stage === 'unknown') return null;
  return stage;
}

// Hele bogens rejse som en lodret daisyUI-tidslinje. Stregen er udfyldt op til
// det aktuelle trin, og hvert trins tilstand står også som tekst, så den ikke
// kun vises med farve. På mobil er den kortere: mindre luft, og kommende
// trin viser kun navnet. Det næste emne i interviewet er markeret "Næste".
function Journey({
  book,
  topics,
  nextKey,
  editable,
  enough,
  full,
  answerTopics,
}: {
  book: Book;
  topics: BookStory['topics'];
  nextKey: string | undefined;
  editable: boolean;
  // Der er fortalt nok til bogen: emnerne kan kun udvides, ikke rettes.
  enough: boolean;
  // Bogen har det højeste antal emner: der er intet at tilføje.
  full: boolean;
  // Svarene pr. emne. Tom, mens de hentes, så stregerne står tomme et øjeblik.
  answerTopics: BookAnswers['topics'];
}) {
  const { t } = useI18n();
  const steps = journeySteps(book);
  const current = currentJourneyStep(book);
  const next = nextStep(book);
  // En færdig bog har klaret hele rejsen.
  const currentIndex =
    book.progress.stage === 'ready' ? steps.length : current ? steps.indexOf(current) : -1;
  const stage = book.progress.stage;
  // Vi lægger kapitlerne eller skriver kapitel 1 til smagsprøven.
  const drafting =
    stage === 'outline' || (stage === 'sample' && book.progress.actor === 'storvify');
  // Vi læser svarene og samler navne, steder og årstal.
  const extracting = stage === 'facts' && book.progress.actor === 'storvify';

  return (
    <ul className="timeline timeline-vertical timeline-compact timeline-snap-icon mt-5">
      {steps.map((step, index) => {
        const state: StageState =
          index < currentIndex ? 'done' : index === currentIndex ? 'current' : 'upcoming';
        return (
          // timeline-snap-icon giver en tom venstrekolonne, der skubber
          // tidslinjen væk fra overskriften. Den fjernes, så tidslinjen står
          // lige under "Bogens rejse".
          <li key={step} className="[--timeline-col-start:0]">
            {index > 0 && <hr className={index <= currentIndex ? 'bg-primary' : 'bg-base-300'} />}
            <div className="timeline-middle">
              <StageMark
                state={state}
                locked={
                  (step === 'review' || step === 'voicing') &&
                  currentIndex < steps.indexOf('review')
                }
                working={
                  state === 'current' &&
                  ((step === 'facts' && extracting) ||
                    (step === 'sample' && drafting) ||
                    (step === 'review' && stage === 'writing') ||
                    (step === 'voicing' && book.progress.actor !== 'user'))
                }
              />
            </div>
            {/* Det aktuelle trin står i et kort med sin knap, så man kan se,
                hvor man er. Færdige trin er dæmpede. */}
            <div
              className={`timeline-end w-full ${index < steps.length - 1 ? 'mb-4 lg:mb-7' : ''} ${
                state === 'current' ? 'ml-2 rounded-3xl bg-base-200 p-4 lg:p-5' : 'pl-1'
              }`}
            >
              {state === 'current' ? (
                <p className="float-right ml-3 rounded-full bg-primary px-2.5 py-0.5 text-xs font-bold text-primary-content">
                  {t('journey.state.current')}
                </p>
              ) : (
                <p className="sr-only">{t(`journey.state.${state}`)}</p>
              )}
              <h3
                className={
                  state === 'current'
                    ? 'text-lg font-bold leading-snug'
                    : state === 'done'
                      ? 'text-[17px] font-medium leading-snug'
                      : 'text-[17px] leading-snug sv-muted'
                }
              >
                {t(`journey.step.${step}`)}
              </h3>
              {/* Efter købet siger trinnets boks det samme bedre. */}
              {!(state === 'current' && (step === 'review' || step === 'voicing')) && (
                <p
                  className={
                    state === 'upcoming'
                      ? 'mt-0.5 hidden text-[15px] leading-snug sv-muted lg:block'
                      : 'mt-0.5 text-[15px] leading-snug sv-muted'
                  }
                >
                  {t(
                    step === 'sample' && state === 'current' && drafting
                      ? 'journey.drafting'
                      : step === 'facts' && state === 'current' && extracting
                        ? 'journey.extracting'
                        : `journey.${step}`,
                  )}
                </p>
              )}
              {step === 'review' && stage === 'writing' && book.chapters.total > 0 && (
                <WritingProgress done={book.chapters.done} total={book.chapters.total} />
              )}
              {step === 'review' && stage === 'review' && <Written />}
              {step === 'voicing' && stage === 'voicing' && <VoicingProgress book={book} />}
              {step === 'facts' && state === 'current' && extracting && (
                <FactsProgress book={book} />
              )}
              {step === 'sample' && state === 'current' && drafting && (
                <SampleProgress book={book} />
              )}
              {step === 'interview' && state === 'current' && topics.length > 0 && (
                <ul className="mt-3 flex flex-col rounded-box border border-base-300 bg-base-100 px-4 py-1">
                  {topics.map((topic, i) => {
                    const status = topic.key === nextKey ? 'next' : topic.status;
                    const told = answerTopics.find((a) => a.key === topic.key)?.answers ?? [];
                    const answered = answeredQuestions(told, mainCount(topic));
                    return (
                      // Hele rækken åbner interviewet på emnet, så man selv
                      // kan vælge, hvor man begynder. Bagefter fortsætter
                      // interviewet med næste emne uden svar.
                      <li key={topic.key} className="border-b border-base-300 last:border-b-0">
                        <Link
                          to={`${bookPath(book, 'interview')}?topic=${topic.key}`}
                          className="-mx-2 flex min-h-11 items-center gap-3 rounded-field px-2 py-2.5 transition-colors hover:bg-base-300/60"
                        >
                          {/* Fluebenet kommer først, når emnets tre spørgsmål er
                              besvaret, så det siger det samme som stregerne. */}
                          <TopicMark
                            status={
                              status === 'done' && answered < TOPIC_QUESTIONS ? 'started' : status
                            }
                          />
                          <span
                            className={
                              status === 'todo' || status === 'done'
                                ? 'flex-1 text-base'
                                : 'flex-1 text-base font-bold'
                            }
                          >
                            {topic.title}
                          </span>
                          {/* Et fortalt emne viser, hvor mange af dets tre
                              spørgsmål der er besvaret (som i interviewet og "Dine svar"). */}
                          {status === 'done' ? (
                            <TopicBar n={i + 1} answered={answered} />
                          ) : (
                            status !== 'todo' && (
                              <span className="text-sm sv-muted">{t(`story.topic.${status}`)}</span>
                            )
                          )}
                          <ChevronRightIcon className="size-4 shrink-0 sv-muted" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
              {state === 'current' && next && (
                <NextStepButton step={next} className="mt-4 hidden lg:inline-flex" />
              )}
              {step === 'interview' && state === 'current' && editable && !(enough && full) && (
                <Link
                  to={bookPath(book, 'topics')}
                  className="btn mt-3 gap-1.5 rounded-full border-0 bg-base-100 px-5 text-[15px] font-medium hover:bg-base-300"
                >
                  {enough ? <PlusIcon className="size-4" /> : <PencilIcon className="size-4" />}
                  {t(enough ? 'story.addTopic' : 'story.editTopics')}
                </Link>
              )}
            </div>
            {index < steps.length - 1 && (
              <hr className={index < currentIndex ? 'bg-primary' : 'bg-base-300'} />
            )}
          </li>
        );
      })}
    </ul>
  );
}

// Bogen er sendt tilbage fra faktatrinnet, fordi vi ikke kunne få en historie
// ud af nok af svarene (volapyk-tjekket, docs/BOOK_PIPELINE.md). Beskeden står
// øverst, så længe et svar er markeret, og peger på Dine svar.
function UnclearNotice({ book, topics }: { book: Book; topics: BookAnswers['topics'] }) {
  const { t } = useI18n();
  if (!topics.some((topic) => topic.answers.some((answer) => answer.unclear))) return null;
  return (
    <section
      aria-labelledby="unclear"
      aria-live="polite"
      className="mb-4 rounded-3xl border border-base-300 bg-base-200 p-5 sm:p-6"
    >
      <h2 id="unclear" className="text-xl font-bold leading-snug">
        {t('unclear.title')}
      </h2>
      <p className="mt-1.5 text-[15px] leading-relaxed sv-muted">{t('unclear.lead')}</p>
      <Link to={bookPath(book, 'answers')} className={JOURNEY_BUTTON}>
        {t('unclear.action')}
        <ChevronRightIcon className="size-4" />
      </Link>
    </section>
  );
}

// Fejler dispositionen, mens vi lægger kapitlerne, startes den igen herfra
// med det samme. Ellers står intet her: scenen i kortets sted og den aktive
// prik i rejsen viser, at der arbejdes.
function DraftingFailed({ book }: { book: Book }) {
  const { t } = useI18n();
  const outline = useBookOutline(book.id);
  const retry = useRetryOutline(book.id);
  if (outline.data?.status !== 'failed') return null;
  return (
    <section
      aria-labelledby="drafting"
      aria-live="polite"
      className="mt-6 rounded-3xl border border-base-300 bg-base-200 p-5 sm:p-6"
    >
      {/* Ikonet står på linje med titlen, som fluebenet på fakta-sidens
          færdig-kort. Fejlen står lige over knappen, den hører til, og
          knappen fylder bunden, fordi det er det eneste, man kan gøre her. */}
      <div className="flex items-center gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary/20 text-secondary">
          <AlertIcon className="size-4.5" />
        </span>
        <h2 id="drafting" className="text-xl font-bold leading-snug">
          {t('drafting.failed')}
        </h2>
      </div>
      <p className="mt-2.5 text-[15px] leading-relaxed sv-muted">{t('drafting.failedLead')}</p>
      <div className="mt-5 flex flex-col gap-3">
        {retry.isError && <FormError>{t('outline.error')}</FormError>}
        <button
          type="button"
          onClick={() => retry.mutate()}
          disabled={retry.isPending}
          className="btn btn-primary h-12 w-full rounded-full text-base font-medium"
        >
          {retry.isPending ? (
            <span className="loading loading-spinner loading-sm" />
          ) : (
            <RetryIcon className="size-4" />
          )}
          {t('outline.retry')}
        </button>
      </div>
    </section>
  );
}

// Kapitlerne lægges på ca. 20 sek., og kapitel 1 skrives på ca. 2 min. (målt
// på de seneste bøger 26. nov. 2026). Mens kapitel 1 skrives, regnes fra, hvornår
// forslaget blev valgt, plus tiden til forslagene, så linjen fortsætter.
const OUTLINE_SECONDS = 20;
const SAMPLE_SECONDS = 150;

// Mens vi lægger kapitlerne og skriver kapitel 1: linjen, tiden tilbage og
// trinnet, vi er på. Bogen hentes igen hvert 5. sekund (useBook).
function SampleProgress({ book }: { book: Book }) {
  const { t } = useI18n();
  const { data } = useBookOutline(book.id);
  if (!data?.startedAt) return null;
  const writing = book.progress.stage === 'sample';
  const start = new Date(
    Date.parse(data.startedAt) - (writing ? OUTLINE_SECONDS * 1000 : 0),
  ).toISOString();
  return (
    <div className="mt-3 rounded-box border border-base-300 bg-base-100 p-4">
      <WaitingProgress
        key={start}
        steps={[
          { label: t('sample.step.outline'), from: 0 },
          { label: t('sample.step.chapter'), from: 0 },
        ]}
        current={writing ? 1 : 0}
        startedAt={start}
        expectedSeconds={SAMPLE_SECONDS}
      />
    </div>
  );
}

// Udtrækket tager ca. 9 sek. pr. side: jo mere der er fortalt, jo flere fakta
// skriver Opus. Målt 30. nov. 2026: Opus alene 44-67 sek. for 10 sider, og
// 191 sek. i alt for en Livshistorie på 20.
const FACTS_SECONDS_PER_PAGE = 9;

// Mens vi læser svarene: linjen og trinnene fra startedAt (Opus, derefter Jevs
// tjek). Fakta hentes igen hvert 3. sekund (useBookFacts), indtil listen er
// klar.
function FactsProgress({ book }: { book: Book }) {
  const { t } = useI18n();
  // Adressens id (bogens kode), ikke book.id: siden har bogen i cachen under
  // det, så det er den nøgle, der skal genhentes, når fakta er klar.
  const { id = '' } = useParams();
  const facts = useBookFacts(id);
  const queryClient = useQueryClient();
  const status = facts.data?.status;
  // Når listen er klar, hentes bogen igen, så trinnet skifter til brugerens
  // tur. Det samme, når bogen er sendt tilbage til svarene (status null,
  // volapyk-tjekket): så hentes svarene med, og de markerede vises.
  useEffect(() => {
    if (status !== undefined && status !== 'extracting')
      void queryClient.invalidateQueries({ queryKey: queryKeys.books.detail(id) });
  }, [status, id, queryClient]);
  if (!facts.data) return null;
  return (
    <div className="mt-3 rounded-box border border-base-300 bg-base-100 p-4">
      <WaitingProgress
        steps={[
          { label: t('facts.step.read'), from: 0 },
          { label: t('facts.step.check'), from: 65 },
          { label: t('facts.step.ready'), from: 90 },
        ]}
        startedAt={facts.data.startedAt}
        expectedSeconds={bookPages(book.templateId, book.extraPages) * FACTS_SECONDS_PER_PAGE}
      />
    </div>
  );
}

// Skrivningen kan måles: ét kapitel ad gangen. Siden henter bogen igen hvert
// 5. sekund, mens der skrives (useBook).
function WritingProgress({ done, total }: { done: number; total: number }) {
  const { t } = useI18n();
  return (
    <div className="mt-3 rounded-box border border-base-300 bg-base-100 p-4">
      <p role="status" className="text-base font-bold">
        {done < total
          ? t('journey.writingProgress', { current: done + 1, total })
          : t('journey.writingChecking')}
      </p>
      <progress
        className="sv-progress progress progress-primary mt-3 w-full"
        value={done}
        max={total}
        aria-label={t('journey.writingLabel', { done, total })}
      />
      <p className="mt-2 text-sm sv-muted">{t('journey.writingLabel', { done, total })}</p>
    </div>
  );
}

// Bogen er skrevet og venter på gennemlæsningen (trinnet review):
// boksen siger, at skrivningen er færdig, og at det er ens tur.
function Written() {
  const { t } = useI18n();
  return (
    <div role="status" className="mt-3 rounded-box border border-base-300 bg-base-100 p-4">
      <p className="text-base font-bold">{t('journey.written')}</p>
      <p className="mt-0.5 text-sm sv-muted">{t('journey.writtenLead')}</p>
    </div>
  );
}

// Mens bogen læses op (trinnet voicing, docs/STORY_FLOW.md): vores tur efter
// godkendelsen. Boksen viser stemmen og hvor mange kapitler, der er læst op,
// og teksten kan læses imens. Når alle har lyd, hentes bogen igen, så trinnet
// skifter til ready, og siden sender videre til den færdige bog.
function VoicingProgress({ book }: { book: Book }) {
  const { id = '' } = useParams();
  const { t } = useI18n();
  const audio = useBookAudio(id);
  const queryClient = useQueryClient();
  const chapters = audio.data?.chapters ?? [];
  const done = chapters.filter((chapter) => chapter.status === 'ready').length;
  const total = chapters.length;
  const allReady = total > 0 && done === total;
  useEffect(() => {
    if (allReady) void queryClient.invalidateQueries({ queryKey: queryKeys.books.detail(id) });
  }, [allReady, id, queryClient]);

  if (!audio.data) return null;
  const delayed = chapters.some((chapter) => chapter.status === 'failed' && !chapter.blocked);
  const label = t('voicing.progress', { done, total });
  return (
    <>
      <div className="mt-3 rounded-box border border-base-300 bg-base-100 p-4">
        <p role="status" className="text-base font-bold">
          {t(`voicing.title.${audio.data.voice}`)}
        </p>
        <progress
          className="sv-progress progress progress-primary mt-3 w-full"
          value={done}
          max={total}
          aria-label={label}
        />
        <p className="mt-2 text-sm sv-muted">{label}</p>
        {delayed && <p className="mt-0.5 text-sm sv-muted">{t('voicing.delayed')}</p>}
      </div>
      {chapters.map(
        (chapter) =>
          chapter.blocked && (
            // Nøglen skifter, når forslaget kommer, så felterne får det.
            <BlockedAudioCard
              key={`${chapter.chapterId}-${chapter.blocked.state}`}
              bookId={id}
              chapter={chapter}
              blocked={chapter.blocked}
            />
          ),
      )}
      <Link to={bookPath(book, 'review')} className={JOURNEY_BUTTON}>
        <BookOpenIcon className="size-4" />
        {t('voicing.read')}
      </Link>
    </>
  );
}

// Mens kapitel 1 og bogen skrives: kapitlerne fra den valgte disposition glider
// ind i bogen (samme scene som ventesiden), så man kan se, at der arbejdes.
// Indtil dispositionen er valgt, er det emnerne. Fejler dispositionen, står
// scenen ikke, for så arbejdes der ikke (DraftingFailed viser fejlen).
function WritingScene({ id, fallback }: { id: string; fallback: string[] }) {
  const { data } = useBookOutline(id);
  if (data?.status === 'failed') return null;
  const chosen = data?.chosen != null ? data.proposals[data.chosen] : undefined;
  const chips = chosen?.chapters.map((chapter) => chapter.title) ?? fallback;
  return <BookScene chips={chips} className="" />;
}

// Resten af bogen er låst, indtil den er købt, så de to sidste trin har en lås.
function StageMark({
  state,
  working,
  locked,
}: {
  state: StageState;
  working: boolean;
  locked: boolean;
}) {
  if (state === 'done') {
    return (
      <span className="flex size-7 items-center justify-center rounded-full bg-primary text-primary-content">
        <CheckIcon className="size-4" />
      </span>
    );
  }
  // Mens Storvify arbejder, løber en bue rundt om prikken, og prikken
  // pulserer, så man kan se, at der sker noget. Står stille ved reduceret bevægelse.
  if (state === 'current' && working) {
    return (
      <span className="relative flex size-7 items-center justify-center rounded-full border-2 border-primary/25 bg-base-100">
        <span
          aria-hidden
          className="absolute -inset-0.5 animate-spin rounded-full border-2 border-transparent border-t-primary [animation-duration:900ms] motion-reduce:animate-none"
        />
        <span className="sv-now size-2.5 rounded-full bg-primary" />
      </span>
    );
  }
  if (state === 'current') {
    return (
      <span className="flex size-7 items-center justify-center rounded-full border-2 border-primary bg-base-100">
        <span className="size-2.5 rounded-full bg-primary" />
      </span>
    );
  }
  if (locked) {
    return (
      <span className="flex size-7 items-center justify-center rounded-full border-2 border-base-300 bg-base-100 sv-muted">
        <LockIcon className="size-3.5" />
      </span>
    );
  }
  return <span className="block size-7 rounded-full border-2 border-base-300 bg-base-100" />;
}
