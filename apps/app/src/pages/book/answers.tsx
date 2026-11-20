import {
  useBook,
  useBookAnswers,
  useBookStory,
  useRetryTranscription,
  useSaveTextAnswer,
  useUpdateAnswer,
} from '@storvify/api-client';
import {
  BOOK_ENOUGH_SHARE,
  bookFill,
  countWords,
  enoughForBook,
  topicEnoughMinutes,
  topicMinutes,
  type Book, type BookAnswers, type BookStory, type TopicFollowUp } from '@storvify/shared';
import type { Session } from '@supabase/supabase-js';
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Link, Navigate, useNavigate, useOutletContext, useParams } from 'react-router';
import { FormError } from '../../components/ui/form-error';
import { FADE_ABOVE, FLOW_BUTTON, FlowBackBar, FlowFooter, STORY_WIDTH } from '../../components/book/flow';
import {
  CheckIcon,
  ChevronRightIcon,
  CopyIcon,
  HelpIcon,
  InfoIcon,
  LockIcon,
  MessageIcon,
  MicIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from '../../components/icons';
import { AnswerMenu, DeleteAnswerDialog, useLongPress } from '../../components/book/answer-actions';
import { useMedia } from '../../components/ui/drag-to-close';
import { StartFactsButton } from '../../components/book/start-facts-button';
import { TellMoreCard, TellMoreComposer, type TellMoreAbout } from '../../components/book/tell-more';
import { TopicBar } from '../../components/book/topic-progress';
import { useI18n } from '../../i18n/i18n';
import { loadDraft, type DraftKey } from '../../lib/answer-draft';
import { answerSource, answerWhen } from '../../lib/answer-source';
import { topicQuestion } from '../../lib/question';
import { deleteTextDraft, loadTextDraft, saveTextDraft } from '../../lib/text-draft';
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

  if (isPending || answers.isPending || story.isPending) return null;
  if (error || answers.error || story.error) return <Navigate to="/" replace />;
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
  const percent = Math.round(bookFill(book.templateId, perTopic, book.extraPages) * 100);
  const enough = enoughForBook(
    book.templateId,
    perTopic.map((m, i) => ({ told: filled[i]!, minutes: m })),
    book.extraPages,
  );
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
                  className="btn mt-3.5 rounded-full border-base-300 bg-base-200 font-medium"
                >
                  <MicIcon className="size-4" />
                  {t(next ? 'answers.continue' : 'answers.tellMore')}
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
  goal,
  n,
  first,
  last,
  filled,
  lineAbove,
  lineBelow,
  editable,
  followUps,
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
              {/* Opfølgende spørgsmål ses først inde på emnet, så kortet siger, at de venter. */}
              {editable && followUps && (
                <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-accent/15 px-3.5 py-1.5 text-[15px] font-medium">
                  <MessageIcon className="size-4 shrink-0 text-accent" />
                  {t('answers.followUpsWaiting')}
                </p>
              )}
            </div>
            {/* Stregerne står ved knappen: hvor meget der mangler, og hvor man fortsætter. */}
            <div className="flex shrink-0 items-center gap-3">
              <TopicBar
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
  // blive fortalt. Stregerne er tomme, og "Begynd" er den samme pille som "Se og ret".
  const card =
    'flex flex-col gap-3 rounded-3xl border border-base-300 px-5 py-4 sm:flex-row sm:items-center sm:gap-6 lg:px-6';
  const body = (
    <>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3.5 gap-y-1.5">
        <h2 className="text-xl font-bold leading-snug">{topic.title}</h2>
        <span className="text-sm sv-muted">{t('answers.empty')}</span>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <TopicBar minutes={0} written={false} goal={1} />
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

  if (isPending || answers.isPending || story.isPending) return null;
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
  const words = topic.answers.reduce((sum, answer) => sum + countWords(draftOf(answer)), 0);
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
  // Spørgsmålet, man skriver mere til, og på mobil det spørgsmål, hvis valg
  // (Fortæl mere eller Skriv) er foldet ud.
  const [writingTo, setWritingTo] = useState<string | null>(null);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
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
    else setAbout(next);
  }

  async function save() {
    try {
      for (const answer of changed) {
        await update.mutateAsync({
          answerId: answer.id,
          input: { text: draftOf(answer).trim() },
        });
      }
      navigate(`${bookPath(book)}/answers`);
    } catch {
      // Fejlen vises fra update.isError.
    }
  }

  // Kopier og slet pr. afsnit. Med mus står de ved afsnittet, når musen er
  // over det. Uden mus (telefon, tablet) holdes afsnittet inde, og en menu
  // giver Rediger, Kopier og Slet. Teksten er så ikke et felt, før man
  // vælger Rediger, så et tryk for at rulle ikke åbner tastaturet.
  const touch = useMedia('(hover: none)');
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
  const transcribing = topic.answers.some((answer) => answer.text === null && !answer.failed);
  const list = `${bookPath(book)}/answers`;

  // Tråden samlet under spørgsmålene: emnets hovedspørgsmål og hvert
  // opfølgende spørgsmål med de afsnit, der er fortalt til det, nyeste først.
  // Spørgsmålet med det nyeste står øverst. Hovedspørgsmålet står altid med,
  // så man kan fortælle mere om emnet. Er man i gang med at fortælle til et nyt
  // spørgsmål fra kortet, står det øverst, til svaret er gemt.
  const shown = topic.answers.filter((answer) => answer.text === null || answer.text.trim() !== '');
  const order = new Map(written.map((answer, n) => [answer.id, n]));
  const groups: QuestionGroup[] = [];
  for (const answer of shown) {
    const key = answer.followUp?.id ?? TOPIC_GROUP;
    let group = groups.find((item) => item.key === key);
    if (!group) {
      group = { key, followUp: answer.followUp, question: answer.followUp?.text ?? null, answers: [] };
      groups.push(group);
    }
    group.answers.unshift(answer);
  }
  const latest = (group: QuestionGroup) => group.answers[0]?.createdAt ?? '';
  groups.sort((a, b) => latest(b).localeCompare(latest(a)));
  const main = groups.find((group) => group.key === TOPIC_GROUP);
  if (main) main.question = asked ? topicQuestion(asked, t) : null;
  else groups.push({ key: TOPIC_GROUP, followUp: null, question: asked ? topicQuestion(asked, t) : null, answers: [] });
  const tellingTo = about === null ? null : (about.question?.id ?? TOPIC_GROUP);
  if (about?.question && !groups.some((group) => group.key === about.question!.id)) {
    groups.unshift({ key: about.question.id, followUp: about.question, question: about.question.text, answers: [] });
  }
  function record(group: QuestionGroup) {
    setWritingTo(null);
    setOpenGroup(null);
    setAutoStart((count) => count + 1);
    ask(group.followUp ? { question: group.followUp } : {});
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <FlowBackBar to={list} label={t('answers.toAnswers')} width={TOPIC_WIDTH} />
      <main className={`mx-auto flex w-full flex-1 flex-col px-4 pt-6 sm:px-8 lg:px-12 lg:pt-10 ${TOPIC_WIDTH}`}>
        <p className="sv-eyebrow">
          {transcribing || written.length === 0 ? t('answers.eyebrowPlain') : t('answers.eyebrow', { words })}
        </p>
        <h1 className="sv-display mt-1.5 text-[32px] leading-tight lg:text-5xl">{topic.title}</h1>

        {/* Én kolonne i læsebredde: først opgaven (de nye spørgsmål), så teksten. */}
        <div className="mt-6 flex flex-col gap-6">
        {editable && (
          <TellMoreCard followUps={asked?.followUps ?? []} about={about} disabled={telling} onAsk={ask} />
        )}

        <section className="flex flex-col gap-4 sm:rounded-3xl sm:border sm:border-base-300 sm:bg-base-200 sm:p-7">
          <p className="text-[15px] font-bold">
            {t(editable ? (touch ? 'answers.editLabelTouch' : 'answers.editLabel') : 'answers.readLabel')}
          </p>
          {/* Én tekst som en tråd: hvert afsnit har sit mærke i margenen, der
              viser, om det er indtalt eller skrevet, og hvornår. */}
          <div data-answers className="flex flex-col rounded-xl border border-base-300 bg-base-100 px-4 py-3 sm:px-5">
            {groups.map((group, g) => {
              const writing = editable && writingTo === group.key;
              const telling = tellingTo === group.key;
              return (
                // Hvert spørgsmål er sin egen blok, adskilt fra det næste med en
                // streg, så man kan se, hvilke afsnit der hører til hvilket spørgsmål.
                <div
                  key={group.key}
                  className={`group/q ${g > 0 ? 'mt-2 border-t border-base-300 pt-5' : 'pt-1'} pb-1`}
                >
                  <QuestionRow
                    question={group.question}
                    line={writing || telling || group.answers.length > 0}
                    // Man vælger kun én ting ad gangen: ikke mens man skriver eller fortæller.
                    actions={editable && !writing && tellingTo === null}
                    touch={touch}
                    open={openGroup === group.key}
                    onToggle={() => setOpenGroup((current) => (current === group.key ? null : group.key))}
                    onRecord={() => record(group)}
                    onWrite={() => {
                      setOpenGroup(null);
                      setWritingTo(group.key);
                    }}
                  />
                  {writing && (
                    <AddText
                      id={id}
                      draftKey={{ userId, bookId: book.id, topicKey: topic.key }}
                      followUpId={group.followUp?.id}
                      line={telling || group.answers.length > 0}
                      onDone={() => setWritingTo(null)}
                    />
                  )}
                  {telling && (
                    <ThreadRow kind="voice" line={group.answers.length > 0}>
                      <p className="flex items-center gap-2.5 pt-1.5 pb-4 text-[15px] font-medium">
                        <span aria-hidden className="size-2 animate-pulse rounded-full bg-error" />
                        {t('answers.telling')}
                      </p>
                    </ThreadRow>
                  )}
                  {group.answers.map((answer, a) => {
                    // Stregen binder kun spørgsmålet og dets egne afsnit sammen.
                    const line = a < group.answers.length - 1;
                    if (answer.failed) {
                      return (
                        <ThreadRow key={answer.id} kind="voice" line={line}>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 pb-3">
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

        {editable && !about && (
          <FlowFooter error={update.isError && <FormError>{t('answers.saveError')}</FormError>}>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:gap-5">
              <Link to={list} className="btn btn-ghost btn-lg text-lg font-medium">
                {t('answers.cancel')}
              </Link>
              <button
                type="button"
                onClick={save}
                disabled={changed.length === 0 || update.isPending}
                className={SIDE_BY_SIDE_BUTTON}
              >
                {update.isPending && <span className="loading loading-spinner loading-sm" />}
                {t('answers.save')}
              </button>
            </div>
          </FlowFooter>
        )}
      </main>

      {menuFor && (
        <AnswerMenu
          source={answerSource(menuFor, t, locale)}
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
      </div>
      {asField ? (
        <>
          <label htmlFor={`answer-${answer.id}`} className="sr-only">
            {t('answers.answerLabel', { n: n + 1 })}
          </label>
          <textarea
            id={`answer-${answer.id}`}
            value={value}
            autoFocus={touch && editing}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={moveBetweenAnswers}
            rows={Math.min(18, Math.max(2, Math.ceil(value.length / 70)))}
            className="-mx-2 block w-[calc(100%+1rem)] resize-none rounded-lg bg-transparent px-2 pt-1 pb-3 text-[17px] leading-[1.75] [field-sizing:content] focus:bg-base-200/50 focus:outline-none focus-visible:outline-2 focus-visible:outline-base-content/20"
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

// Spørgsmålet, emnets hovedspørgsmål ("topic") eller et opfølgende, og de
// afsnit, der er fortalt til det.
const TOPIC_GROUP = 'topic';
type QuestionGroup = {
  key: string;
  followUp: TopicFollowUp | null;
  question: string | null;
  answers: Topic['answers'];
};

// Spørgsmålet over sine afsnit. Herfra fortæller man mere til netop det
// spørgsmål: Fortæl mere (stemmen, først) eller Skriv. Med mus står de to i
// højre side, når musen er over spørgsmålet og dets afsnit. Uden mus trykker
// man på spørgsmålet, så foldes de ud under det.
function QuestionRow({
  question,
  line,
  actions,
  touch,
  open,
  onToggle,
  onRecord,
  onWrite,
}: {
  question: string | null;
  line: boolean;
  actions: boolean;
  touch: boolean;
  open: boolean;
  onToggle: () => void;
  onRecord: () => void;
  onWrite: () => void;
}) {
  const { t } = useI18n();
  const text = question ?? t('answers.tellMore');
  const buttons = (
    <div className="flex shrink-0 flex-wrap gap-2">
      <button type="button" onClick={onRecord} className="btn btn-accent btn-sm rounded-full px-4 font-medium">
        <MicIcon className="size-4" />
        {t('answers.tellMore')}
      </button>
      <button
        type="button"
        onClick={onWrite}
        className="btn btn-sm rounded-full border-base-300 bg-base-100 px-4 font-medium"
      >
        <PencilIcon className="size-4" />
        {t('answers.write')}
      </button>
    </div>
  );
  return (
    <ThreadRow kind="question" line={line}>
      <div className="flex flex-col gap-2 pt-1 pb-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="min-w-0">
          {actions && touch ? (
            <button
              type="button"
              onClick={onToggle}
              aria-expanded={open}
              className="block text-left text-[17px] font-bold leading-snug"
            >
              {text}
              <span className="sr-only"> {t('answers.addTo')}</span>
            </button>
          ) : (
            <h3 className="text-[17px] font-bold leading-snug">{text}</h3>
          )}
        </div>
        {actions && !touch && (
          <div className="opacity-0 transition-opacity group-hover/q:opacity-100 group-focus-within/q:opacity-100">
            {buttons}
          </div>
        )}
      </div>
      {actions && touch && open && <div className="pb-3">{buttons}</div>}
    </ThreadRow>
  );
}

// Feltet under et spørgsmål, når man har valgt Skriv. Et skrevet afsnit gemmes
// som et nyt svar til spørgsmålet med det samme og lægger sig under feltet,
// og så lukker feltet. Teksten ligger som kladde under emnet
// (lib/text-draft.ts), den samme som i interviewets ark, så den står der
// igen, næste gang man vælger Skriv.
function AddText({
  id,
  draftKey,
  followUpId,
  line,
  onDone,
}: {
  id: string;
  draftKey: DraftKey;
  followUpId: string | undefined;
  // Stregen ned til afsnittene under feltet.
  line: boolean;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const saveText = useSaveTextAnswer(id);
  const [text, setText] = useState(() => loadTextDraft(draftKey));
  return (
    <ThreadRow kind="text" line={line}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          saveText.mutate(
            { topicKey: draftKey.topicKey, text, followUpId },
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
          {/* Lukker feltet, men teksten bliver liggende som kladde. */}
          <button type="button" onClick={onDone} className="btn btn-ghost rounded-full font-medium">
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

// Én række i tråden: margenen med afsnittets mærke (mikrofon for indtalt,
// blyant for skrevet) og stregen ned til næste række, og indholdet til højre.
// Uden `kind` står der kun stregen, fx ud for et opfølgende spørgsmål.
function ThreadRow({
  kind,
  line = false,
  children,
}: {
  kind?: 'voice' | 'text' | 'question';
  line?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3">
      <div aria-hidden className="flex flex-col items-center">
        {kind === 'voice' && (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <MicIcon className="size-4" />
          </span>
        )}
        {kind === 'question' && (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-base-content text-base-100">
            <HelpIcon className="size-4" />
          </span>
        )}
        {kind === 'text' && (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-base-300 sv-muted">
            <PencilIcon className="size-4" />
          </span>
        )}
        {line && <span className="w-px flex-1 bg-base-300" />}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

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
