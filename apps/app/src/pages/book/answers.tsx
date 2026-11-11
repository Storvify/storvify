import { useBook, useBookAnswers, useUpdateAnswer } from '@storvify/api-client';
import { countWords, type Book, type BookAnswers } from '@storvify/shared';
import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { FormError } from '../../components/ui/form-error';
import { FLOW_BUTTON, FLOW_WIDTH, FlowBackBar, FlowFooter, FlowPage } from '../../components/book/flow';
import { ChevronRightIcon, KeyboardIcon, LockIcon, MicIcon, PencilIcon } from '../../components/icons';
import { StartFactsButton } from '../../components/book/start-facts-button';
import { useI18n } from '../../i18n/i18n';

type Topic = BookAnswers['topics'][number];

// Gennemgangen af svarene (designet "Gennemgå dine svar", I6): et kort pr.
// emne med det, der er fortalt, og "Se og ret". Svarene kan rettes, mens
// bogen er i interviewet; derefter bygger fakta på dem, og de vises kun.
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
  const allTold = topics.length > 0 && topics.every((topic) => topic.answers.length > 0);

  return (
    <FlowPage book={book}>
      <section className="sv-step-in mt-2 flex flex-1 flex-col">
        <h1 className="sv-display text-[32px] leading-tight lg:text-5xl">{t('answers.title')}</h1>
        <p className="mt-3 max-w-2xl text-[17px] leading-relaxed sv-muted lg:text-xl">
          {t(editable ? 'answers.lead' : 'answers.leadLocked')}
        </p>
        <ul className="mt-8 flex flex-col gap-4 lg:mt-10">
          {topics.map((topic) => (
            <TopicCard key={topic.key} id={id} topic={topic} editable={editable} />
          ))}
        </ul>
      </section>
      {editable && allTold && (
        <FlowFooter>
          <StartFactsButton id={id} />
        </FlowFooter>
      )}
    </FlowPage>
  );
}

// Hele kortet er linket. Pillen til højre er kun et visuelt tegn på det.
const CARD_PILL =
  'btn btn-ghost pointer-events-none shrink-0 gap-1 rounded-full border-base-300 bg-base-100 px-4 font-medium';

function TopicCard({ id, topic, editable }: { id: string; topic: Topic; editable: boolean }) {
  const { t } = useI18n();
  const texts = topic.answers.flatMap((answer) => (answer.text === null ? [] : [answer.text]));
  const words = texts.reduce((sum, text) => sum + countWords(text), 0);
  const transcribing = topic.answers.some((answer) => answer.text === null);
  const voice = topic.answers.some((answer) => answer.kind === 'voice');
  const told = topic.answers.length > 0;

  const to = told
    ? `/books/${id}/answers/${topic.key}`
    : editable
      ? `/books/${id}/interview?topic=${topic.key}`
      : null;
  const body = (
    <>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
          <h2 className="text-[19px] font-bold leading-snug">{topic.title}</h2>
          <span className="text-sm sv-muted">
            {told
              ? `${t(voice ? 'answers.voice' : 'answers.text')} · ${t('answers.words', { count: words })}`
              : t('answers.empty')}
          </span>
        </div>
        {texts.length > 0 && (
          <p className="mt-1.5 line-clamp-2 text-base leading-relaxed sv-muted">
            {texts.join(' ')}
          </p>
        )}
        {transcribing && <p className="mt-1.5 text-base sv-muted">{t('answers.transcribing')}</p>}
      </div>
      {to && (
        <span className={CARD_PILL}>
          {t(told ? (editable ? 'answers.open' : 'answers.view') : 'answers.tell')}
          <ChevronRightIcon className="size-4" />
        </span>
      )}
    </>
  );
  const card =
    'flex flex-col gap-3 rounded-3xl border border-base-300 bg-base-200 px-5 py-4 sm:flex-row sm:items-center sm:gap-5 lg:px-6';

  return (
    <li>
      {to ? (
        <Link to={to} className={`${card} hover:border-base-content/20 focus-visible:border-base-content/20`}>
          {body}
        </Link>
      ) : (
        <div className={card}>{body}</div>
      )}
    </li>
  );
}

// Ét emne (designet "Se og ret et svar", I7). Et emne kan have flere svar, og
// hvert svar er sin egen række, så hvert får sit eget felt. "Gem ændringer"
// gemmer de felter, der er ændret.
export function AnswerTopic() {
  const { id = '', topic: key = '' } = useParams();
  const { locale } = useI18n();
  const { data: book, isPending, error } = useBook(id);
  const answers = useBookAnswers(id, locale);

  if (isPending || answers.isPending) return null;
  if (error || answers.error) return <Navigate to="/" replace />;
  const topic = answers.data.topics.find((item) => item.key === key);
  if (!topic || topic.answers.length === 0) return <Navigate to={`/books/${id}/answers`} replace />;

  // Kommer der et nyt svar til (et lydsvar, der er skrevet ned), starter felterne forfra.
  const answerIds = topic.answers.map((answer) => `${answer.id}:${answer.text === null}`).join();
  // Det næste emne, der er fortalt om, så man kan læse svarene igennem ét for ét.
  const { topics } = answers.data;
  const next = topics.slice(topics.indexOf(topic) + 1).find((item) => item.answers.length > 0);
  return (
    <TopicEditor
      key={answerIds}
      book={book}
      topic={topic}
      next={next?.key}
      editable={answers.data.editable}
    />
  );
}

function TopicEditor({
  book,
  topic,
  next,
  editable,
}: {
  book: Book;
  topic: Topic;
  next: string | undefined;
  editable: boolean;
}) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const update = useUpdateAnswer(book.id);
  const [drafts, setDrafts] = useState<Record<string, string>>(() =>
    Object.fromEntries(topic.answers.map((answer) => [answer.id, answer.text ?? ''])),
  );
  const words = topic.answers.reduce((sum, answer) => sum + countWords(drafts[answer.id] ?? ''), 0);
  const changed = topic.answers.filter((answer) => {
    const draft = (drafts[answer.id] ?? '').trim();
    return answer.text !== null && draft !== '' && draft !== answer.text;
  });

  async function save() {
    try {
      for (const answer of changed) {
        await update.mutateAsync({
          answerId: answer.id,
          input: { text: (drafts[answer.id] ?? '').trim() },
        });
      }
      navigate(`/books/${book.id}/answers`);
    } catch {
      // Fejlen vises fra update.isError.
    }
  }

  const voice = topic.answers.some((answer) => answer.kind === 'voice');
  const list = `/books/${book.id}/answers`;
  return (
    <div className="flex min-h-dvh flex-col">
      <FlowBackBar to={list} label={t('answers.toAnswers')} width={FLOW_WIDTH} />
      <main className={`mx-auto flex w-full flex-1 flex-col px-4 pt-6 sm:px-8 lg:px-12 lg:pt-10 ${FLOW_WIDTH}`}>
        <p className="sv-eyebrow">{t('answers.eyebrow', { words })}</p>
        <h1 className="sv-display mt-1.5 text-[32px] leading-tight lg:text-5xl">{topic.title}</h1>

        <section className="mt-6 flex flex-col gap-4 rounded-3xl border border-base-300 bg-base-200 p-5 sm:p-7">
          <span className="flex items-center gap-3 text-sm sv-muted">
            {voice ? <MicIcon className="size-5 text-base-content" /> : <PencilIcon className="size-5 text-base-content" />}
            {voice && <Wave />}
            {t(voice ? 'answers.voiceNoted' : 'answers.text')}
          </span>
          <p className="text-[15px] font-bold">
            {t(editable ? 'answers.editLabel' : 'answers.readLabel')}
          </p>
          {topic.answers.map((answer, n) =>
            answer.text === null ? (
              <p key={answer.id} className="rounded-xl border border-base-300 bg-base-100 px-5 py-4 text-[17px] sv-muted">
                {t('answers.transcribing')}
              </p>
            ) : editable ? (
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
                  rows={Math.min(18, Math.max(6, Math.ceil((drafts[answer.id] ?? '').length / 80)))}
                  className="textarea w-full rounded-xl border-base-300 bg-base-100 px-5 py-4 text-[17px] leading-[1.75]"
                />
              </div>
            ) : (
              <p
                key={answer.id}
                className="whitespace-pre-wrap rounded-xl border border-base-300 bg-base-100 px-5 py-4 text-[17px] leading-[1.75]"
              >
                {answer.text}
              </p>
            ),
          )}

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
                to={`/books/${book.id}/interview?topic=${topic.key}`}
                className="btn btn-accent btn-lg rounded-full font-medium"
              >
                <MicIcon className="size-5" />
                {t('answers.tellMore')}
              </Link>
              <Link
                to={`/books/${book.id}/interview?topic=${topic.key}&mode=text`}
                className="link link-hover inline-flex min-h-11 items-center gap-2 text-[15px] font-medium sv-muted"
              >
                <KeyboardIcon className="size-4" />
                {t('answers.writeMore')}
              </Link>
              <span className="basis-full text-sm sv-muted">{t('answers.moreHint')}</span>
            </div>
          )}
        </section>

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

function Wave() {
  return (
    <span aria-hidden className="flex h-6 items-center gap-[3px]">
      {WAVE.map((height, i) => (
        <span key={i} className="w-[2px] rounded-full bg-base-content/70" style={{ height }} />
      ))}
    </span>
  );
}
