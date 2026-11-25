import {
  queryKeys,
  useBook,
  useBookAnswers,
  useBookAudio,
  useBookLiveUpdates,
  useBookOutline,
  useBookStory,
} from '@storvify/api-client';
import {
  answersEditable,
  answeredQuestions,
  BookTemplateIdSchema,
  TOPIC_QUESTIONS,
  type Book,
  type BookAnswers,
  type BookStory,
  type TopicStatus,
} from '@storvify/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { BookScene, FADE_ABOVE, FlowBackBar, STORY_WIDTH } from '../../components/book/flow';
import {
  BookOpenIcon,
  CheckIcon,
  ChevronRightIcon,
  HelpIcon,
  LockIcon,
  MicIcon,
  PencilIcon,
} from '../../components/icons';
import { BookProgress } from '../../components/book/book-progress';
import { StoryGuide } from '../../components/book/story-guide';
import { StartFactsButton } from '../../components/book/start-facts-button';
import { TopicBar } from '../../components/book/topic-progress';
import { useI18n } from '../../i18n/i18n';
import { useSession } from '../../lib/use-session';
import { bookTotals } from '../../lib/book-progress';
import { mainCount } from '../../lib/question';
import { bookPath } from '../../lib/stages';

// Storyflowet efter opsætningen (docs/STORY_FLOW.md), designet "Din historie" (vises som "Overblik").
// Til venstre hvor langt interviewet er og knappen videre; til højre en lodret
// tidslinje over hele bogens rejse, hvor interviewets emner ligger i det
// aktuelle trin. På mobil står de under hinanden. Knappen går til interviewet
// (routes/interview.tsx).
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

  if (isPending || story.isPending) return null;
  if (error || story.error) return <Navigate to="/" replace />;
  // Fortæl frit har ingen emner; mens der fortælles, hører bogen til sine minder.
  // En færdig bog viser ikke sin konstruktion igen.
  if (book.setupStep || book.progress.stage === 'memories' || book.progress.stage === 'ready') {
    return <Navigate to={`/books/${id}`} replace />;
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
  // Der er fortalt nok til en bog (enoughForBook): næste skridt er at gøre
  // klar til bogen (fakta).
  const ready = telling && story.data.enough;
  // Det emne, interviewet fortsætter med: det første uden svar (routes/interview.tsx).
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
          {/* Bogtypen står som overlinje, og bogens egen titel er kortets overskrift. */}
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

          {/* Mobil og tablet: svarene under kortet, og knappen videre står fast
              nederst. Desktop: knappen videre og svarene side om side. */}
          {answerCount > 0 && (
            <AnswersButton
              book={book}
              className={telling ? 'mt-4 w-full lg:hidden' : 'mt-4 w-full'}
            />
          )}
          {ready && <MoreFirstButton id={id} className="mt-2.5 w-full lg:hidden" />}

          {drafting && <DraftingStatus book={book} />}
          {book.progress.stage === 'writing' && (
            <WritingScene id={id} fallback={topics.map((topic) => topic.title)} />
          )}

          {telling && (
            // Side om side kun, når kolonnen har plads til begge knapper på én linje.
            <div className="@container mt-6 hidden flex-col gap-2.5 lg:flex">
              <div className="flex flex-col gap-3 @lg:flex-row @lg:flex-wrap @lg:items-start">
                <div className="flex flex-col gap-2.5 @lg:[&>.btn]:w-auto @lg:[&>.btn]:px-8">
                  <StartButton id={id} answerCount={answerCount} ready={ready} more={needMore} />
                </div>
                {answerCount > 0 && <AnswersButton book={book} className="w-full @lg:w-auto" />}
                {ready && <MoreFirstButton id={id} className="w-full @lg:w-auto" />}
              </div>
              <ActionNote answerCount={answerCount} />
            </div>
          )}
          {next && <NextStepButton step={next} className="mt-6 hidden w-full lg:flex" />}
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
                <StartButton id={id} answerCount={answerCount} ready={ready} more={needMore} />
                <ActionNote answerCount={answerCount} />
              </>
            )}
          </div>
        )}
      </main>
      <StoryGuide open={guide} onClose={() => setGuide(false)} telling={telling} />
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
      to={`/books/${id}/interview${more ? '?more=1' : ''}`}
      className="btn btn-primary btn-lg w-full text-lg font-medium"
    >
      {t(more ? 'story.tellMore' : answerCount > 0 ? 'story.continue' : 'story.start')}
    </Link>
  );
}

// Noten under knappen videre. Den står kun, før det første svar: derefter har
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
      to={`${bookPath(book)}/answers`}
      className={`btn border-0 bg-base-200 hover:bg-base-300 btn-lg text-[17px] font-medium ${className}`}
    >
      {answersEditable(book) && <PencilIcon className="size-5" />}
      {t(answersEditable(book) ? 'story.editAnswers' : 'story.seeAnswers')}
    </Link>
  );
}

// Der er nok til bogen, men man kan altid fortælle mere først. Står ved "Se
// dine svar", ikke i den faste bund, som er til det næste skridt.
function MoreFirstButton({ id, className }: { id: string; className: string }) {
  const { t } = useI18n();
  return (
    <Link
      to={`/books/${id}/interview?more=1`}
      className={`btn border-0 bg-base-200 hover:bg-base-300 btn-lg text-[17px] font-medium ${className}`}
    >
      <MicIcon className="size-5" />
      {t('story.tellMoreFirst')}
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
  if (stage === 'facts') return { to: `${bookPath(book)}/facts`, label: 'journey.checkFacts' };
  if (stage === 'review') return { to: `${bookPath(book)}/review`, label: 'journey.readBook' };
  if (stage === 'sample' && actor !== 'storvify')
    return { to: `${bookPath(book)}/sample`, label: 'journey.hearSample' };
  return null;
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

// Når teksten er låst: videre til oplæsningen (routes/voice.tsx).
type StageState = 'done' | 'current' | 'upcoming';

// Rejsen, som brugeren ser den. Backendens trin samles: dispositionen og
// kapitel 1 er ét trin, fordi de sker af sig selv efter hinanden, og alt efter
// købet (resten skrives, gennemlæsning, oplæsning) er ét trin.
type JourneyStep =
  'setup' | 'interview' | 'memories' | 'facts' | 'drafting' | 'sample' | 'finishing';

function journeySteps(book: Book): JourneyStep[] {
  const told = book.flow.filter(
    (stage): stage is 'setup' | 'interview' | 'memories' | 'facts' =>
      stage === 'setup' || stage === 'interview' || stage === 'memories' || stage === 'facts',
  );
  return [...told, 'drafting', 'sample', 'finishing'];
}

function currentJourneyStep(book: Book): JourneyStep | null {
  const { stage, actor } = book.progress;
  if (stage === 'outline' || (stage === 'sample' && actor === 'storvify')) return 'drafting';
  if (stage === 'writing' || stage === 'review' || stage === 'voicing') return 'finishing';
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
  answerTopics,
}: {
  book: Book;
  topics: BookStory['topics'];
  nextKey: string | undefined;
  editable: boolean;
  // Svarene pr. emne. Tom, mens de hentes, så stregerne står tomme et øjeblik.
  answerTopics: BookAnswers['topics'];
}) {
  const { t } = useI18n();
  const steps = journeySteps(book);
  const current = currentJourneyStep(book);
  // En færdig bog har klaret hele rejsen.
  const currentIndex =
    book.progress.stage === 'ready' ? steps.length : current ? steps.indexOf(current) : -1;
  const stage = book.progress.stage;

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
                locked={step === 'finishing' && state === 'upcoming'}
                working={
                  state === 'current' &&
                  (step === 'drafting' || (step === 'finishing' && stage !== 'review'))
                }
              />
            </div>
            <div
              className={
                index < steps.length - 1
                  ? 'timeline-end mb-4 w-full pl-1 lg:mb-7'
                  : 'timeline-end w-full pl-1'
              }
            >
              <p className="sr-only">{t(`journey.state.${state}`)}</p>
              <h3
                className={
                  state === 'upcoming'
                    ? 'text-[17px] leading-snug sv-muted'
                    : 'text-[17px] font-bold leading-snug'
                }
              >
                {t(`journey.step.${step}`)}
              </h3>
              <p
                className={
                  state === 'upcoming'
                    ? 'mt-0.5 hidden text-[15px] leading-snug sv-muted lg:block'
                    : 'mt-0.5 text-[15px] leading-snug sv-muted'
                }
              >
                {t(
                  step === 'drafting' && state === 'done'
                    ? 'journey.draftingDone'
                    : `journey.${step}`,
                )}
              </p>
              {step === 'finishing' && stage === 'writing' && book.chapters.total > 0 && (
                <WritingProgress done={book.chapters.done} total={book.chapters.total} />
              )}
              {step === 'finishing' && stage === 'voicing' && <VoicingProgress book={book} />}
              {step === 'finishing' && stage === 'review' && (
                <Link to={`${bookPath(book)}/review`} className={JOURNEY_BUTTON}>
                  {t('journey.readBook')}
                  <ChevronRightIcon className="size-4" />
                </Link>
              )}
              {step === 'facts' && state === 'current' && (
                <Link to={`${bookPath(book)}/facts`} className={JOURNEY_BUTTON}>
                  {t('journey.checkFacts')}
                  <ChevronRightIcon className="size-4" />
                </Link>
              )}
              {step === 'sample' && state === 'current' && (
                <Link to={`${bookPath(book)}/sample`} className={JOURNEY_BUTTON}>
                  {t('journey.hearSample')}
                  <ChevronRightIcon className="size-4" />
                </Link>
              )}
              {step === 'interview' && state === 'current' && topics.length > 0 && (
                <ul className="mt-3 flex flex-col rounded-box border border-base-300 bg-base-200 px-4 py-1">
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
                          to={`${bookPath(book)}/interview?topic=${topic.key}`}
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
              {step === 'interview' && state === 'current' && editable && (
                <Link
                  to={`${bookPath(book)}/topics`}
                  className="btn btn-ghost mt-2 -ml-3 gap-2 text-[15px] font-medium"
                >
                  <PencilIcon className="size-4" />
                  {t('story.editTopics')}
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

// Mens vi lægger kapitlerne og skriver kapitel 1: hvad der sker lige nu, og
// at siden opdaterer sig selv (useBook spørger igen hvert 5. sekund). Fejler
// dispositionen, kan den startes igen på /outline.
function DraftingStatus({ book }: { book: Book }) {
  const { t } = useI18n();
  const outline = useBookOutline(book.id);
  const failed = outline.data?.status === 'failed';
  const writing = book.progress.stage === 'sample';
  const steps = [t('drafting.step.outline'), t('drafting.step.chapter'), t('drafting.step.ready')];
  const now = writing ? 1 : 0;
  return (
    <>
      <section
        aria-labelledby="drafting"
        aria-live="polite"
        className="mt-6 rounded-3xl border border-base-300 bg-base-200 p-5 sm:p-6"
      >
        <h2 id="drafting" className="text-xl font-bold leading-snug">
          {t(failed ? 'drafting.failed' : 'drafting.title')}
        </h2>
        <p className="mt-1.5 text-[15px] leading-relaxed sv-muted">
          {t(failed ? 'drafting.failedLead' : 'drafting.lead')}
        </p>
        {failed ? (
          <Link to={`${bookPath(book)}/outline`} className={JOURNEY_BUTTON}>
            {t('outline.retry')}
            <ChevronRightIcon className="size-4" />
          </Link>
        ) : (
          <ol className="mt-4 flex flex-col gap-2.5">
            {steps.map((label, i) => (
              <li
                key={label}
                aria-current={i === now ? 'step' : undefined}
                className={`flex items-center gap-3 text-base ${i === now ? 'font-bold' : i > now ? 'sv-muted' : ''}`}
              >
                {i < now ? (
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-content">
                    <CheckIcon className="size-3.5" />
                  </span>
                ) : i === now ? (
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-primary">
                    <span className="sv-now size-2 rounded-full bg-primary" />
                  </span>
                ) : (
                  <span className="size-6 shrink-0 rounded-full border-2 border-base-300" />
                )}
                {label}
              </li>
            ))}
          </ol>
        )}
      </section>
      {!failed && <WritingPage />}
    </>
  );
}

// Linjernes bredde på siden, der skrives.
const PAGE_LINES = [100, 92, 100, 78, 100, 64, 96, 40];

// Under ventetiden: en side med "Kapitel 1", hvor linjerne skrives én ad gangen
// bag en blinkende markør, så man kan se, at der arbejdes. Når siden er fuld,
// begynder den forfra. Ved reduceret bevægelse står siden stille og fyldt.
function WritingPage() {
  const { t } = useI18n();
  const [shown, setShown] = useState(() =>
    matchMedia('(prefers-reduced-motion: reduce)').matches ? PAGE_LINES.length : 1,
  );
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => setShown((n) => (n >= PAGE_LINES.length ? 1 : n + 1)), 700);
    return () => clearInterval(timer);
  }, []);
  return (
    <div
      aria-hidden
      className="mx-auto mt-8 w-full max-w-sm rounded-lg border border-base-300 bg-white px-7 pt-7 pb-9 lg:mt-10"
    >
      <p className="sv-display text-xl">{t('drafting.page')}</p>
      {/* Alle linjer står der hele tiden, så siden ikke vokser; de kommende er
          usynlige. Nøglen skifter, når en linje kommer frem, så den skrives igen. */}
      <div className="mt-4 flex flex-col gap-3">
        {PAGE_LINES.map((width, i) => (
          <div key={i} className="flex h-3.5 items-center gap-1">
            {i < shown ? (
              <span
                key="on"
                className="sv-type h-1.5 rounded-full bg-base-300"
                style={{ width: `${width}%` }}
              />
            ) : (
              <span key="off" className="invisible h-1.5" />
            )}
            {i === shown - 1 && <span className="sv-cursor h-3.5 w-0.5 shrink-0 bg-secondary" />}
          </div>
        ))}
      </div>
    </div>
  );
}

// Skrivningen kan måles: ét kapitel ad gangen. Siden henter bogen igen hvert
// 5. sekund, mens der skrives (useBook).
function WritingProgress({ done, total }: { done: number; total: number }) {
  const { t } = useI18n();
  return (
    <div className="mt-3 rounded-box border border-base-300 bg-base-200 p-4">
      <p role="status" className="text-base font-bold">
        {done < total
          ? t('journey.writingProgress', { current: done + 1, total })
          : t('journey.writingChecking')}
      </p>
      <progress
        className="progress progress-primary mt-3 w-full"
        value={done}
        max={total}
        aria-label={t('journey.writingLabel', { done, total })}
      />
      <p className="mt-2 text-sm sv-muted">{t('journey.writingLabel', { done, total })}</p>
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
  const delayed = chapters.some((chapter) => chapter.status === 'failed');
  const label = t('voicing.progress', { done, total });
  return (
    <>
      <div className="mt-3 rounded-box border border-base-300 bg-base-200 p-4">
        <p role="status" className="text-base font-bold">
          {t(`voicing.title.${audio.data.voice}`)}
        </p>
        <progress
          className="progress progress-primary mt-3 w-full"
          value={done}
          max={total}
          aria-label={label}
        />
        <p className="mt-2 text-sm sv-muted">
          {label} · {t(delayed ? 'voicing.delayed' : 'voicing.lead')}
        </p>
      </div>
      <Link to={`${bookPath(book)}/review`} className={JOURNEY_BUTTON}>
        <BookOpenIcon className="size-4" />
        {t('voicing.read')}
      </Link>
    </>
  );
}

// Mens bogen skrives: kapitlerne fra den valgte disposition glider ind i bogen
// (samme scene som ventesiden), så man kan se, at der arbejdes. Indtil
// dispositionen er hentet, er det emnerne.
function WritingScene({ id, fallback }: { id: string; fallback: string[] }) {
  const { data } = useBookOutline(id);
  const chosen = data?.chosen != null ? data.proposals[data.chosen] : undefined;
  const chips = chosen?.chapters.map((chapter) => chapter.title) ?? fallback;
  return <BookScene chips={chips} className="mt-8 lg:mt-10" />;
}

// Resten af bogen er låst, indtil den er købt, så det sidste trin har en lås.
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
  if (state === 'current') {
    return (
      <span className="flex size-7 items-center justify-center rounded-full border-2 border-primary bg-base-100">
        <span className={`size-2.5 rounded-full bg-primary ${working ? 'sv-now' : ''}`} />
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

// Emnets status fra api'en, "next" for det emne, interviewet fortsætter med,
// eller "started" for et emne med svar, hvor ikke alle spørgsmål er besvaret.
function TopicMark({ status }: { status: TopicStatus | 'next' | 'started' }) {
  if (status === 'done') {
    return (
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-content">
        <CheckIcon className="size-3.5" />
      </span>
    );
  }
  // Prikken betyder "i gang": emnet har svar, men ikke til alle spørgsmål.
  if (status === 'active' || status === 'started') {
    return (
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-primary">
        <span className="size-2 rounded-full bg-primary" />
      </span>
    );
  }
  // Det næste emne er ikke begyndt endnu: en tom ring i bogens farve.
  if (status === 'next') {
    return <span className="size-6 shrink-0 rounded-full border-2 border-primary" />;
  }
  return <span className="size-6 shrink-0 rounded-full border border-base-300 bg-base-100" />;
}
