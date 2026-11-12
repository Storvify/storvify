import {
  useBook,
  useBookAnswers,
  useBookStory,
  useRetryTranscription,
  useUpdateAnswer,
} from '@storvify/api-client';
import {
  BOOK_ENOUGH_SHARE,
  bookFill,
  countWords,
  enoughForBook,
  TOPIC_ENOUGH_MINUTES,
  topicMinutes,
  WORDS_PER_MINUTE,
  type Book, type BookAnswers, type BookStory } from '@storvify/shared';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { FormError } from '../../components/ui/form-error';
import { FLOW_BUTTON, FlowBackBar, FlowFooter, STORY_WIDTH } from '../../components/book/flow';
import { CheckIcon, ChevronRightIcon, InfoIcon, KeyboardIcon, LockIcon, MicIcon, PencilIcon } from '../../components/icons';
import { StartFactsButton } from '../../components/book/start-facts-button';
import { useI18n } from '../../i18n/i18n';
import { topicQuestion } from '../../lib/question';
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

  if (isPending || answers.isPending) return null;
  if (error || answers.error) return <Navigate to="/" replace />;
  // Fortæl frit har ingen emner; minderne har deres egen side.
  if (book.flow.includes('memories')) return <Navigate to={`/books/${id}/memories`} replace />;

  const { topics, editable } = answers.data;
  // Et emne er fortalt, når der står noget i det, som i api'en (answerRows).
  // Tidslinjen er kun bordeaux der og på stregen mellem to fortalte emner.
  const filled = topics.map((topic) => topic.answers.some(hasContent));
  const told = filled.filter(Boolean).length;
  const allTold = topics.length > 0 && told === topics.length;
  // Bjælken viser, hvor fuld bogen er, med et mærke ved "nok til en bog". Samme
  // regel som api'en, før bogen kan samles (enoughForBook).
  const perTopic = topics.map((topic) => topicMinutes(topic.answers));
  const percent = Math.round(bookFill(perTopic) * 100);
  const enough = enoughForBook(perTopic.map((m, i) => ({ told: filled[i]!, minutes: m })));
  const gatherTip = t(enough ? 'answers.gatherNote' : allTold ? 'answers.gatherMore' : 'answers.gatherLocked');
  const next = topics.find((_, i) => !filled[i]);
  const all = topics.flatMap((topic) => topic.answers);
  const words = all.reduce((sum, answer) => sum + countWords(answer.text ?? ''), 0);
  const minutes = Math.round(all.reduce((sum, answer) => sum + (answer.durationMs ?? 0), 0) / 60_000);
  const ready = book.progress.stage === 'ready';

  return (
    <div className="flex min-h-dvh flex-col">
      <FlowBackBar
        to={ready ? `${bookPath(book)}/read` : bookOverviewPath(book)}
        label={t(ready ? 'book.toBook' : 'book.toOverview')}
        width={STORY_WIDTH}
      />
      <main className={`sv-step-in mx-auto w-full flex-1 ${STORY_WIDTH} px-4 pt-6 pb-14 sm:px-8 lg:px-12 lg:pt-10`}>
        <p className="sv-eyebrow">{book.title}</p>
        <h1 className="sv-display mt-1.5 text-[32px] leading-tight lg:text-5xl">{t('answers.title')}</h1>
        <p className="mt-3 max-w-2xl text-[17px] leading-relaxed sv-muted lg:text-lg">
          {t(editable ? 'answers.lead' : 'answers.leadLocked')}
        </p>

        <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-10">
          {/* daisyUI-tidslinje med emnernes numre til venstre, ud for titlen.
              Stregen er mørk, så længe emnerne over den er fortalt. */}
          <ol className="timeline timeline-vertical timeline-compact">
            {topics.map((topic, i) => (
              <TopicRow
                key={topic.key}
                book={book}
                topic={topic}
                n={i + 1}
                first={i === 0}
                last={i === topics.length - 1}
                filled={filled[i]!}
                lineAbove={i > 0 && filled[i - 1]! && filled[i]!}
                lineBelow={filled[i]! && filled[i + 1] === true}
                editable={editable}
              />
            ))}
          </ol>

          <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
            <section className="rounded-3xl bg-primary p-7 text-primary-content">
              {/* Tippet ved ikonet siger, hvad der skal til, før bogen kan samles.
                  Ikonet står i kortets højre kant, så tippet har kortets bredde. */}
              <div className="-my-1.5 flex items-center justify-between gap-3">
                <h2 className="text-[13px] font-medium uppercase tracking-[0.12em] opacity-80">
                  {t('answers.book')}
                </h2>
                {editable && (
                  <button
                    type="button"
                    aria-label={gatherTip}
                    data-tip={gatherTip}
                    className="tooltip tooltip-left min-[1440px]:tooltip-top -mr-1.5 flex size-8 [--tt-bg:var(--color-base-200)] before:text-base-content items-center justify-center rounded-full opacity-80 before:w-64 before:max-w-none before:rounded-xl before:px-4 before:py-3 before:text-left before:text-sm before:leading-snug before:whitespace-normal hover:opacity-100 focus-visible:opacity-100"
                  >
                    <InfoIcon className="size-5" />
                  </button>
                )}
              </div>
              <BookFill bookId={book.id} percent={percent} />
              <dl className="mt-5 grid grid-cols-3 gap-3">
                <div>
                  <dt className="text-sm opacity-80">{t('answers.statTopics')}</dt>
                  <dd className="mt-0.5 text-[22px] font-bold">
                    {t('answers.topicsValue', { done: told, total: topics.length })}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm opacity-80">{t('answers.statWords')}</dt>
                  <dd className="mt-0.5 text-[22px] font-bold">{words.toLocaleString(locale)}</dd>
                </div>
                {minutes > 0 && (
                  <div>
                    <dt className="text-sm opacity-80">{t('answers.statTold')}</dt>
                    <dd className="mt-0.5 text-[22px] font-bold">{t('answers.minutes', { count: minutes })}</dd>
                  </div>
                )}
              </dl>
              {editable && (
                <>
                  <div className="mt-6 flex flex-col [&_.alert]:mb-3">
                    <StartFactsButton
                      id={id}
                      label="answers.gather"
                      disabled={!enough}
                      className="btn btn-lg w-full rounded-full border-0 bg-base-100 text-lg font-medium text-base-content hover:bg-base-200 disabled:bg-primary-content/20 disabled:text-primary-content/60"
                    />
                  </div>
                </>
              )}
            </section>

            {editable && next && (
              <section className="rounded-3xl border border-base-300 px-6 py-5">
                <h2 className="text-[17px] font-bold">{t('answers.moreTitle')}</h2>
                <p className="mt-1.5 text-[15px] leading-normal sv-muted">
                  {t('answers.nextTopic')}{' '}
                  <strong className="font-medium text-base-content">{next.title}</strong>
                </p>
                <Link
                  to={`${bookPath(book)}/interview?topic=${next.key}`}
                  className="btn mt-3.5 rounded-full border-base-300 bg-base-200 font-medium"
                >
                  <MicIcon className="size-4" />
                  {t('answers.continue')}
                </Link>
              </section>
            )}
          </aside>
        </div>
      </main>
    </div>
  );
}

// Den procent, bjælken sidst viste pr. bog i denne fane. Kommer man tilbage
// efter at have fortalt mere, glider bjælken og tallet op derfra.
const lastFill = new Map<string, number>();

// Procenten og bjælken med mærket ved "nok til en bog". Som en download, der
// kan bruges før den er færdig: resten gør bogen rigere. Tallet tælles op, og
// bjælken følger det samme tal, så de bevæger sig sammen.
function BookFill({ bookId, percent }: { bookId: string; percent: number }) {
  const { t } = useI18n();
  const shown = useCountUp(lastFill.get(bookId) ?? percent, percent);
  useEffect(() => {
    lastFill.set(bookId, percent);
  }, [bookId, percent]);
  return (
    <>
      <p className="mt-2.5 text-2xl font-bold tabular-nums">{t('answers.fill', { percent: shown })}</p>
      <div className="relative mt-3.5 pb-7">
        <div
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={t('answers.fillLabel', { percent, mark: BOOK_ENOUGH_SHARE * 100 })}
          className="h-2 w-full overflow-hidden rounded-full bg-primary-content/20"
        >
          <div className="h-full rounded-full bg-primary-content" style={{ width: `${shown}%` }} />
        </div>
        <span
          aria-hidden
          style={{ left: `${BOOK_ENOUGH_SHARE * 100}%` }}
          className="absolute top-0 flex -translate-x-1/2 flex-col items-center"
        >
          <span className="-mt-1 h-4 w-[3px] rounded-full bg-primary-content ring-2 ring-primary" />
          <span className="mt-1 text-xs whitespace-nowrap opacity-80">{t('answers.mark')}</span>
        </span>
      </div>
    </>
  );
}

// Et tal, der tælles op (eller ned) fra `from` til `to` med en blød
// opbremsning. Ændres `to` undervejs, fortsætter det fra det viste tal. Uden
// bevægelse (prefers-reduced-motion) står det bare på `to`.
function useCountUp(from: number, to: number, duration = 1100): number {
  const [value, setValue] = useState(from);
  const current = useRef(from);
  useEffect(() => {
    const start = current.current;
    if (start === to || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      current.current = to;
      setValue(to);
      return;
    }
    const began = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - began) / duration);
      const next = Math.round(start + (to - start) * (1 - (1 - p) ** 3));
      current.current = next;
      setValue(next);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [to, duration]);
  return value;
}

// Et svar med indhold: tekst, eller et lydsvar, der stadig skrives ned.
function hasContent(answer: Topic['answers'][number]): boolean {
  return answer.text === null ? !answer.failed : answer.text.trim() !== '';
}

// Hele kortet er linket. Pillen til højre er kun et visuelt tegn på det.
const CARD_PILL =
  'btn btn-ghost pointer-events-none shrink-0 gap-1 rounded-full border-base-300 bg-base-100 px-4 font-medium';

// Ét emne i listen: fortalte emner som kort med "Se og ret", resten stiplede.
// Nummeret står i kortet, udfyldt når emnet er fortalt.
function TopicRow({
  book,
  topic,
  n,
  first,
  last,
  filled,
  lineAbove,
  lineBelow,
  editable,
}: {
  book: Book;
  topic: Topic;
  n: number;
  first: boolean;
  last: boolean;
  filled: boolean;
  lineAbove: boolean;
  lineBelow: boolean;
  editable: boolean;
}) {
  const { t } = useI18n();
  // Kortet til at se og rette står, når der er noget at se eller prøve igen.
  const told = topic.answers.some((answer) => hasContent(answer) || answer.failed);
  const texts = topic.answers.flatMap((answer) => (answer.text === null ? [] : [answer.text]));
  const words = texts.reduce((sum, text) => sum + countWords(text), 0);
  const failed = topic.answers.some((answer) => answer.failed);
  const transcribing = topic.answers.some((answer) => answer.text === null && !answer.failed);
  const voice = topic.answers.some((answer) => answer.kind === 'voice');
  // Ordtallet venter, til alt er skrevet ned, så det ikke står "0 ord" undervejs.
  const status = failed
    ? t('answers.failedShort')
    : transcribing
      ? t('answers.transcribing')
      : t('answers.words', { count: words });

  return (
    // Den tomme venstrekolonne fjernes, så numrene flugter med siden. Rækken
    // over nummeret har fast højde, så nummeret står ud for titlen, og stregen
    // over det fylder afstanden helt op til forrige emne: ingen huller.
    <li className="[--timeline-col-start:0] [--timeline-row-start:1.375rem]">
      {!first && <hr className={`w-[3px] ${lineAbove ? 'bg-primary' : 'bg-base-300'}`} />}
      <div className="timeline-middle">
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
      <div className={`timeline-end w-full min-w-0 pl-2 sm:pl-3 ${last ? '' : 'mb-3'}`}>
        {told ? (
          <Link
            to={`${bookPath(book)}/answers/${topic.key}`}
            className="flex flex-col gap-3 rounded-3xl border border-base-300 bg-base-200 px-5 py-5 hover:border-base-content/20 focus-visible:border-base-content/20 sm:flex-row sm:items-center sm:gap-6 lg:px-6"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
                <h2 className="text-xl font-bold leading-snug">{topic.title}</h2>
                <span className={`flex items-center gap-2 text-sm ${failed ? 'text-error' : 'sv-muted'}`}>
                  {voice && <SmallWave />}
                  {`${t(voice ? 'answers.voice' : 'answers.text')} · ${status}`}
                </span>
              </div>
              {texts.length > 0 && (
                <p className="mt-2 line-clamp-2 text-base leading-relaxed sv-muted">{texts.join(' ')}</p>
              )}
            </div>
            {/* Ringen står ved knappen: hvor meget der mangler, og hvor man fortsætter. */}
            <div className="flex shrink-0 items-center gap-3">
              <TopicRing
                n={n}
                minutes={topicMinutes(topic.answers)}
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

const RING = 2 * Math.PI * 12;

// En ring, der fyldes efter, hvor meget der er fortalt under emnet, op til
// TOPIC_ENOUGH_MINUTES. Er der nok, er den fyldt ud med et flueben. Ringen er
// kun vejledende og låser ikke noget. Nummeret står kun i skærmlæserens tekst.
// Er alle svar under emnet skrevet, tælles i ord i stedet for minutter.
function TopicRing({ n, minutes, written }: { n: number; minutes: number; written: boolean }) {
  const { t } = useI18n();
  const share = Math.min(1, minutes / TOPIC_ENOUGH_MINUTES);
  const enough = share >= 1;
  const words = Math.round(minutes * WORDS_PER_MINUTE);
  const goalWords = TOPIC_ENOUGH_MINUTES * WORDS_PER_MINUTE;
  const label = enough
    ? t('answers.ringEnough', { n })
    : written
      ? t('answers.ringWords', { n, words, goal: goalWords })
      : t('answers.ring', { n, minutes: Math.round(minutes), goal: TOPIC_ENOUGH_MINUTES });
  // Tipboksen siger, hvor meget der mangler: i minutter, når der er talt, og i
  // ord, når alt er skrevet. Aldrig "0" før ringen er fyldt.
  const tip = enough
    ? t('answers.ringTipEnough')
    : written
      ? t('answers.ringTipWords', { left: Math.max(1, goalWords - words) })
      : t('answers.ringTip', { left: Math.max(1, Math.ceil(TOPIC_ENOUGH_MINUTES - minutes)) });
  return (
    <span
      role="img"
      aria-label={label}
      data-tip={tip}
      className={`tooltip relative flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold before:text-sm before:font-medium ${enough ? 'bg-primary text-primary-content' : 'bg-base-100'}`}
    >
      {!enough && (
        <svg viewBox="0 0 28 28" aria-hidden className="absolute inset-0 size-7 -rotate-90">
          <circle cx="14" cy="14" r="12" fill="none" strokeWidth="2.5" className="stroke-base-300" />
          {share > 0 && (
            <circle
              cx="14"
              cy="14"
              r="12"
              fill="none"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={`${RING * share} ${RING}`}
              className="stroke-primary"
            />
          )}
        </svg>
      )}
      {enough && <CheckIcon className="size-4" />}
    </span>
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
  const card =
    'flex flex-col gap-3 rounded-3xl border border-base-300 px-5 py-4 sm:flex-row sm:items-center sm:gap-6 lg:px-6';
  const body = (
    <>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3.5 gap-y-1.5">
        <h2 className="text-xl font-bold leading-snug">{topic.title}</h2>
        <span className="text-sm sv-muted">{t('answers.empty')}</span>
      </div>
      <div className="flex shrink-0 items-center gap-3">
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

// Ét emne (designet "Se og ret et svar", I7). Et emne kan have flere svar
// (én række pr. optagelse), men de vises som én tekst med et afsnit pr. svar.
// Hvert afsnit er sit eget felt, og "Gem ændringer" gemmer dem, der er ændret.
// Til højre spørgsmålet, der blev stillet, så man kan se, hvad svaret er til.
export function AnswerTopic() {
  const { id = '', topic: key = '' } = useParams();
  const { locale } = useI18n();
  const { data: book, isPending, error } = useBook(id);
  const answers = useBookAnswers(id, locale);
  const story = useBookStory(id, locale);

  if (isPending || answers.isPending || story.isPending) return null;
  if (error || answers.error || story.error) return <Navigate to="/" replace />;
  const topic = answers.data.topics.find((item) => item.key === key);
  if (!topic || topic.answers.length === 0) return <Navigate to={`/books/${id}/answers`} replace />;

  // Kommer der et nyt svar til (et lydsvar, der er skrevet ned), starter felterne forfra.
  const answerIds = topic.answers
    .map((answer) => `${answer.id}:${answer.text === null}:${answer.failed}`)
    .join();
  // Det næste emne, der er fortalt om, så man kan læse svarene igennem ét for ét.
  const { topics } = answers.data;
  const next = topics.slice(topics.indexOf(topic) + 1).find((item) => item.answers.length > 0);
  const asked = story.data.topics.find((item) => item.key === key);
  return (
    <TopicEditor
      key={answerIds}
      book={book}
      topic={topic}
      asked={asked}
      next={next?.key}
      editable={answers.data.editable}
    />
  );
}

function TopicEditor({
  book,
  topic,
  asked,
  next,
  editable,
}: {
  book: Book;
  topic: Topic;
  asked: BookStory['topics'][number] | undefined;
  next: string | undefined;
  editable: boolean;
}) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const update = useUpdateAnswer(book.id);
  const retry = useRetryTranscription(book.id);
  const [drafts, setDrafts] = useState<Record<string, string>>(() =>
    Object.fromEntries(topic.answers.map((answer) => [answer.id, answer.text ?? ''])),
  );
  const words = topic.answers.reduce((sum, answer) => sum + countWords(drafts[answer.id] ?? ''), 0);
  // Et tømt felt gemmes også: så er afsnittet slettet.
  const changed = topic.answers.filter(
    (answer) => answer.text !== null && (drafts[answer.id] ?? '').trim() !== answer.text,
  );

  async function save() {
    try {
      for (const answer of changed) {
        await update.mutateAsync({
          answerId: answer.id,
          input: { text: (drafts[answer.id] ?? '').trim() },
        });
      }
      navigate(`${bookPath(book)}/answers`);
    } catch {
      // Fejlen vises fra update.isError.
    }
  }

  async function retryFailed() {
    try {
      for (const answer of failed) await retry.mutateAsync(answer.id);
    } catch {
      // Fejlen vises fra retry.isError.
    }
  }

  const voice = topic.answers.some((answer) => answer.kind === 'voice');
  // Tomme svar (en tavs optagelse eller et slettet afsnit) vises ikke, så der
  // ikke står tomme felter midt i teksten.
  const written = topic.answers.filter((answer) => answer.text !== null && answer.text.trim() !== '');
  const failed = topic.answers.filter((answer) => answer.failed);
  const transcribing = topic.answers.some((answer) => answer.text === null && !answer.failed);
  const list = `${bookPath(book)}/answers`;
  return (
    <div className="flex min-h-dvh flex-col">
      <FlowBackBar to={list} label={t('answers.toAnswers')} width={STORY_WIDTH} />
      <main className={`mx-auto flex w-full flex-1 flex-col px-4 pt-6 sm:px-8 lg:px-12 lg:pt-10 ${STORY_WIDTH}`}>
        <p className="sv-eyebrow">
          {transcribing || written.length === 0 ? t('answers.eyebrowPlain') : t('answers.eyebrow', { words })}
        </p>
        <h1 className="sv-display mt-1.5 text-[32px] leading-tight lg:text-5xl">{topic.title}</h1>

        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-10">
        <section className="flex flex-col gap-4 rounded-3xl border border-base-300 bg-base-200 p-5 sm:p-7">
          <span className="flex items-center gap-3 text-sm sv-muted">
            {voice ? <MicIcon className="size-5 text-base-content" /> : <PencilIcon className="size-5 text-base-content" />}
            {voice && <Wave />}
            {t(voice ? (transcribing ? 'answers.voice' : 'answers.voiceNoted') : 'answers.text')}
          </span>
          <p className="text-[15px] font-bold">
            {t(editable ? 'answers.editLabel' : 'answers.readLabel')}
          </p>
          {/* Én tekst: optagelserne står som afsnit i samme felt. */}
          <div data-answers className="flex flex-col rounded-xl border border-base-300 bg-base-100 py-2">
            {written.map((answer, n) =>
              editable ? (
                <div key={answer.id}>
                  <label htmlFor={`answer-${answer.id}`} className="sr-only">
                    {t('answers.answerLabel', { n: n + 1 })}
                  </label>
                  <textarea
                    id={`answer-${answer.id}`}
                    value={drafts[answer.id] ?? ''}
                    onChange={(event) =>
                      setDrafts((prev) => ({ ...prev, [answer.id]: event.target.value }))
                    }
                    onKeyDown={moveBetweenAnswers}
                    rows={Math.min(18, Math.max(2, Math.ceil((drafts[answer.id] ?? '').length / 70)))}
                    className="block w-full resize-none rounded-lg bg-transparent px-5 py-2 text-[17px] leading-[1.75] [field-sizing:content] focus:bg-base-200/50 focus:outline-none focus-visible:outline-2 focus-visible:outline-base-content/20"
                  />
                </div>
              ) : (
                <p key={answer.id} className="whitespace-pre-wrap px-5 py-2 text-[17px] leading-[1.75]">
                  {answer.text}
                </p>
              ),
            )}
            {transcribing && (
              <p className="flex items-center gap-2.5 px-5 py-2 text-[17px] sv-muted">
                <span className="loading loading-dots loading-sm" />
                {t('answers.transcribing')}
              </p>
            )}
            {failed.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-2">
                <p className="text-[15px] text-error">{t('answers.failed')}</p>
                <button
                  type="button"
                  onClick={retryFailed}
                  disabled={retry.isPending}
                  className="btn btn-sm rounded-full border-base-300 bg-base-200 font-medium"
                >
                  {retry.isPending && <span className="loading loading-spinner loading-xs" />}
                  {t('answers.retry')}
                </button>
                {retry.isError && (
                  <p className="basis-full text-sm sv-muted">{t('answers.retryError')}</p>
                )}
              </div>
            )}
          </div>

          {/* Hvor knapperne til at tilføje mere normalt står: hvorfor svarene er låst. */}
          {!editable && (
            <p className="mt-2 flex items-start gap-3 border-t border-base-300 pt-5 text-[15px] leading-relaxed sv-muted">
              <LockIcon className="mt-0.5 size-5 shrink-0 text-base-content" />
              {t('answers.lockedNote')}
            </p>
          )}

          {editable && (
            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-base-300 pt-5">
              <span className="basis-full text-[15px] font-bold">{t('answers.more')}</span>
              <Link
                to={`${bookPath(book)}/interview?topic=${topic.key}`}
                className="btn btn-accent btn-lg rounded-full font-medium"
              >
                <MicIcon className="size-5" />
                {t('answers.tellMore')}
              </Link>
              <Link
                to={`${bookPath(book)}/interview?topic=${topic.key}&mode=text`}
                className="link link-hover inline-flex min-h-11 items-center gap-2 text-[15px] font-medium sv-muted"
              >
                <KeyboardIcon className="size-4" />
                {t('answers.writeMore')}
              </Link>
              <span className="basis-full text-sm sv-muted">{t('answers.moreHint')}</span>
            </div>
          )}
        </section>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
          {asked && (
            <section className="rounded-3xl border border-base-300 px-6 py-5">
              <h2 className="sv-eyebrow">{t('answers.askedTitle')}</h2>
              <p className="mt-2 text-lg font-bold leading-snug">{topicQuestion(asked, t)}</p>
              {asked.prompts.length > 0 && (
                <>
                  <p className="mt-4 text-[15px] font-bold">{t('answers.promptsTitle')}</p>
                  <ul className="mt-1.5 flex list-disc flex-col gap-1 pl-5 text-[15px] leading-normal sv-muted">
                    {asked.prompts.map((prompt) => (
                      <li key={prompt}>{prompt}</li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          )}
          {editable && (
            <section className="rounded-3xl border border-base-300 bg-base-200 px-6 py-5">
              <h2 className="text-[17px] font-bold">{t('answers.howTitle')}</h2>
              <ul className="mt-2.5 flex list-disc flex-col gap-1.5 pl-5 text-[15px] leading-normal sv-muted">
                <li>{t('answers.how1')}</li>
                <li>{t('answers.how2')}</li>
                <li>{t('answers.how3')}</li>
              </ul>
            </section>
          )}
        </aside>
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
              <Link to={next ? `${list}/${next}` : list} className={FLOW_BUTTON}>
                {t(next ? 'answers.next' : 'answers.toAnswers')}
                {next && <ChevronRightIcon className="size-5" />}
              </Link>
            </div>
          </FlowFooter>
        )}

        {editable && (
          <FlowFooter error={update.isError && <FormError>{t('answers.saveError')}</FormError>}>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:gap-5">
              <Link to={list} className="btn btn-ghost btn-lg text-lg font-medium">
                {t('answers.cancel')}
              </Link>
              <button
                type="button"
                onClick={save}
                disabled={changed.length === 0 || update.isPending}
                className={FLOW_BUTTON}
              >
                {update.isPending && <span className="loading loading-spinner loading-sm" />}
                {t('answers.save')}
              </button>
            </div>
          </FlowFooter>
        )}
      </main>
    </div>
  );
}

// Lydbølgen ved "Fortalt med din stemme": kun pynt, så skærmlæsere springer den over.
const WAVE = [6, 12, 9, 16, 11, 20, 14, 8, 18, 12, 22, 15, 9, 17, 11, 7, 14, 10, 18, 9, 13, 7];

// Den lille bølge ved emnets status i listen.
const SMALL_WAVE = [6, 10, 14, 9, 16, 12, 7, 13, 16, 10, 6, 4];

function SmallWave() {
  return (
    <span aria-hidden className="flex h-4 items-center gap-0.5">
      {SMALL_WAVE.map((height, i) => (
        <span key={i} className="w-[3px] rounded-sm bg-current" style={{ height }} />
      ))}
    </span>
  );
}

function Wave() {
  return (
    <span aria-hidden className="sv-wave-fade flex h-6 items-center gap-[3px]">
      {WAVE.map((height, i) => (
        <span key={i} className="w-[2px] rounded-full bg-base-content/70" style={{ height }} />
      ))}
    </span>
  );
}
