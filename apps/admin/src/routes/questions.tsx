import {
  ApiError,
  useQuestionBank,
  useTranslateMissing,
  useTranslationUsage,
  useUpdateQuestion,
} from '@storvify/api-client';
import {
  NarratorSchema,
  LATER_QUESTION_CATEGORIES,
  missingPrompts,
  QuestionCategorySchema,
  QuestionTypeSchema,
  translationLocales,
  type FollowUp,
  type Narrator,
  type Question,
  type QuestionBank,
  type QuestionCategory,
  type QuestionType,
} from '@storvify/shared';
import { useCallback, useMemo, useState } from 'react';
import { Card } from '../components/card';
import { InfoIcon, PlusIcon, SearchIcon, TranslateIcon } from '../components/icons';
import { badgeClass, FilterChips, PageHeader, softButton } from '../components/support-parts';
import { QuestionEditor, type EditorTarget } from '../components/question-editor';
import { QuestionText } from '../components/question-text';
import { QuestionsSkeleton } from '../components/skeleton';
import { useI18n } from '../i18n/i18n';
import { Spaced } from '../components/spaced';
import {
  needsTranslation,
  stateClass,
  translationState,
  type TranslationState,
} from '../lib/translation-state';

type Filters = {
  search: string;
  category?: QuestionCategory;
  type?: QuestionType;
  narrator?: Narrator;
  translation?: TranslationState;
  // Kun reservespørgsmål uden ledetråde (missingPrompts i shared).
  missingPrompts: boolean;
  // Sekundære spørgsmål, eller dem interviewet ikke bruger.
  usage?: Usage;
  // Ét hovedspørgsmål ("<emne>:<nummer>"), valgt i kortet over sekundære spørgsmål.
  reserveFor?: string;
  archived: boolean;
};

type Usage = 'reserve' | 'unused';

const NO_FILTERS: Filters = { search: '', missingPrompts: false, archived: false };

// Hvert hovedspørgsmål i emnekataloget skal have tre sekundære spørgsmål
// (docs/BOOK_PIPELINE.md, "Primære og sekundære spørgsmål").
const RESERVES_PER_QUESTION = 3;

// Et sekundært spørgsmål (reserve) er koblet til et hovedspørgsmål. Det er den
// eneste del af banken, interviewet bruger.
const isReserve = (question: Question) =>
  question.topicKey !== null && question.topicQuestion !== null;

const reserveKey = (question: Question) => `${question.topicKey}:${question.topicQuestion}`;

// Spørgsmålsbanken (docs/BOOK_PIPELINE.md). Øverst kortet over de sekundære
// spørgsmål, som interviewet bruger, pr. emne og hovedspørgsmål. Kortet over
// kategorier og typer er foldet sammen, fordi interviewet ikke vælger derfra
// endnu. Nye og rettede spørgsmål laves i et sidepanel. Banken hentes hel og
// filtreres her, fordi den kun er nogle hundrede rækker.
export function Questions() {
  const { t } = useI18n();
  const bank = useQuestionBank();
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [editor, setEditor] = useState<EditorTarget | null>(null);
  const closeEditor = useCallback(() => setEditor(null), []);

  if (bank.isPending) {
    return <QuestionsSkeleton />;
  }
  if (bank.error) {
    const forbidden = bank.error instanceof ApiError && bank.error.status === 403;
    return (
      <Card>
        <p>{t(forbidden ? 'questions.forbidden' : 'questions.error')}</p>
      </Card>
    );
  }

  const { questions, followUps, topics } = bank.data;
  const active = questions.filter((question) => !question.archivedAt);
  // Panelet viser altid den nyeste udgave, fx efter en ny oversættelse.
  const target =
    editor?.mode === 'edit'
      ? {
          ...editor,
          question: questions.find((q) => q.id === editor.question.id) ?? editor.question,
        }
      : editor;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('questions.title')}
        lead={
          <Spaced>
            {t('questions.summary.reserves', { reserves: active.filter(isReserve).length })}
            {t('questions.summary.unused', { unused: active.filter((question) => !isReserve(question)).length })}
            {t('questions.summary.archived', { archived: questions.length - active.length })}
          </Spaced>
        }
        action={
          <button
            type="button"
            onClick={() => setEditor({ mode: 'new', category: filters.category, type: filters.type })}
            className="btn btn-primary"
          >
            <PlusIcon className="size-4" />
            {t('questions.new')}
          </button>
        }
      />

      <TranslationBar
        missing={active.filter(needsTranslation).length + followUps.filter(needsTranslation).length}
      />

      <p className="flex items-start gap-3 rounded-box border border-base-300 bg-base-100 px-5 py-4 text-[15px] leading-relaxed">
        <InfoIcon className="mt-1 size-[18px] shrink-0" />
        {t('questions.usageNote')}
      </p>

      <ReserveCoverage questions={active} topics={topics} filters={filters} onChange={setFilters} />

      <CoverageMatrix questions={active} filters={filters} onChange={setFilters} />

      <QuestionList
        questions={questions}
        topics={topics}
        filters={filters}
        onChange={setFilters}
        onEdit={(question) => setEditor({ mode: 'edit', question })}
      />

      <FollowUpLadder followUps={followUps} />

      {target && (
        <QuestionEditor target={target} bank={questions} topics={topics} onClose={closeEditor} />
      )}
    </div>
  );
}

// DeepL-forbruget og en knap, der oversætter alt, der mangler eller er forældet
// (gennemlæste tekster røres ikke).
function TranslationBar({ missing }: { missing: number }) {
  const { t, locale } = useI18n();
  const usage = useTranslationUsage();
  const translate = useTranslateMissing();
  const number = new Intl.NumberFormat(locale);
  const share = usage.data?.characterLimit
    ? usage.data.characterCount / usage.data.characterLimit
    : 0;

  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-box border border-base-300 bg-base-200 px-5 py-4 sm:px-7">
      {usage.data && (
        <div className="flex min-w-56 flex-1 items-center gap-3">
          <div
            className="h-2 w-32 overflow-hidden rounded-full bg-base-300"
            aria-hidden
          >
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${Math.min(share * 100, 100)}%` }}
            />
          </div>
          <span className="text-[15px] tabular-nums">
            {t('translation.usage', {
              used: number.format(usage.data.characterCount),
              limit: number.format(usage.data.characterLimit),
            })}
          </span>
        </div>
      )}
      {translate.data && (
        <span className="sv-muted text-[15px]" aria-live="polite">
          {translate.data.failed
            ? t('translation.resultFailed', translate.data)
            : t('translation.result', translate.data)}
        </span>
      )}
      <button
        type="button"
        onClick={() => translate.mutate(undefined)}
        disabled={missing === 0 || translate.isPending}
        className={`${softButton} ml-auto`}
      >
        <TranslateIcon className="size-4" />
        {translate.isPending
          ? t('translation.translating')
          : t('translation.translateMissing', { count: missing })}
      </button>
    </div>
  );
}

// Det, interviewet bruger fra banken: aktive sekundære spørgsmål pr. emne og
// hovedspørgsmål. Færre end tre står i koral. Et klik viser dem i listen, et
// klik mere fjerner filteret igen.
function ReserveCoverage({
  questions,
  topics,
  filters,
  onChange,
}: {
  questions: Question[];
  topics: QuestionBank['topics'];
  filters: Filters;
  onChange: (filters: Filters) => void;
}) {
  const { t } = useI18n();
  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const question of questions.filter(isReserve)) {
      map.set(reserveKey(question), (map.get(reserveKey(question)) ?? 0) + 1);
    }
    return map;
  }, [questions]);
  const columns = Math.max(0, ...topics.map((topic) => topic.questions.length));

  function pick(key: string) {
    const same = filters.reserveFor === key;
    onChange({ ...filters, reserveFor: same ? undefined : key, usage: same ? filters.usage : 'reserve' });
  }

  return (
    <Card title={t('questions.reserves')}>
      <p className="sv-muted -mt-2 mb-5 text-[15px]">
        {t('questions.reservesHint', { count: RESERVES_PER_QUESTION })}
      </p>
      <div className="-mx-5 overflow-x-auto px-5 sm:-mx-7 sm:px-7">
        <table className="w-full min-w-[520px] border-separate border-spacing-1 text-sm tabular-nums">
          <thead>
            <tr>
              <th className="w-44" />
              {Array.from({ length: columns }, (_, i) => (
                <th key={i} scope="col" className="px-1 pb-1 text-[13px] font-normal text-base-content/72">
                  {t('questions.mainQuestion', { n: i + 1 })}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {topics.map((topic) => (
              <tr key={topic.key}>
                <th scope="row" className="truncate px-2 text-left font-normal">
                  {topic.title}
                </th>
                {topic.questions.map((text, i) => {
                  const key = `${topic.key}:${i}`;
                  const value = counts.get(key) ?? 0;
                  const selected = filters.reserveFor === key;
                  return (
                    <td key={key} className="p-0">
                      <button
                        type="button"
                        onClick={() => pick(key)}
                        aria-pressed={selected}
                        title={text}
                        aria-label={`${topic.title}, ${t('questions.mainQuestion', { n: i + 1 })}: ${value}`}
                        className={`h-9 w-full rounded-[10px] text-center transition-opacity hover:opacity-85 aria-pressed:outline aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-base-content ${
                          value < RESERVES_PER_QUESTION
                            ? 'bg-secondary font-bold text-secondary-content'
                            : 'bg-primary text-primary-content'
                        }`}
                      >
                        {value}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

// Celler farves efter antal, så tynde områder springer i øjnene. Tomme celler
// er stiplede: der mangler et spørgsmål af den type i kategorien.
function cellClass(count: number, selected: boolean) {
  if (selected) return 'bg-secondary font-bold text-secondary-content';
  if (count === 0) return 'border border-dashed border-base-content/30 text-base-content/72 hover:bg-base-300/60';
  if (count === 1) return 'bg-base-300 hover:bg-base-content/20';
  if (count <= 3) return 'bg-base-content/25 hover:bg-base-content/35';
  return 'bg-primary font-bold text-primary-content hover:opacity-90';
}

function CoverageMatrix({
  questions,
  filters,
  onChange,
}: {
  questions: Question[];
  filters: Filters;
  onChange: (filters: Filters) => void;
}) {
  const { t } = useI18n();
  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const question of questions) {
      const key = `${question.category}:${question.type}`;
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [questions]);
  const count = (category: QuestionCategory, type: QuestionType) =>
    counts.get(`${category}:${type}`) ?? 0;

  // Et klik på det valgte felt fjerner filteret igen.
  function pick(category?: QuestionCategory, type?: QuestionType) {
    const same = filters.category === category && filters.type === type;
    onChange({ ...filters, category: same ? undefined : category, type: same ? undefined : type });
  }

  return (
    // Foldet sammen, fordi interviewet ikke vælger efter kategori og type endnu.
    <details className="rounded-box border border-base-300 bg-base-200 p-5 sm:p-7">
      <summary className="cursor-pointer text-lg font-bold">{t('questions.matrix')}</summary>
      <p className="sv-muted mt-2 mb-5 text-[15px]">{t('questions.matrixHint')}</p>
      <div className="-mx-5 overflow-x-auto px-5 sm:-mx-7 sm:px-7">
        <table className="w-full min-w-[720px] border-separate border-spacing-1 text-sm tabular-nums">
          <thead>
            <tr>
              <th className="w-40" />
              {QuestionTypeSchema.options.map((type) => (
                <th key={type} scope="col" className="px-1 pb-1 font-normal">
                  <button
                    type="button"
                    onClick={() => pick(undefined, type)}
                    aria-pressed={!filters.category && filters.type === type}
                    className="w-full truncate rounded-md px-1 py-1 text-[13px] text-base-content/72 hover:text-base-content aria-pressed:font-bold aria-pressed:text-base-content"
                  >
                    {t(`type.${type}`)}
                  </button>
                </th>
              ))}
              <th scope="col" className="px-1 pb-1 text-[13px] font-normal text-base-content/72">
                {t('questions.total')}
              </th>
            </tr>
          </thead>
          <tbody>
            {QuestionCategorySchema.options.map((category) => {
              const total = QuestionTypeSchema.options.reduce(
                (sum, type) => sum + count(category, type),
                0,
              );
              return (
                <tr key={category}>
                  <th scope="row" className="text-left font-normal">
                    <button
                      type="button"
                      onClick={() => pick(category)}
                      aria-pressed={filters.category === category && !filters.type}
                      className="w-full truncate rounded-lg px-2 py-1.5 text-left hover:bg-base-300/60 aria-pressed:bg-primary aria-pressed:font-bold aria-pressed:text-primary-content"
                    >
                      {t(`category.${category}`)}
                      {LATER_QUESTION_CATEGORIES.includes(category) && (
                        <span className="ml-1.5 text-xs opacity-80">{t('category.later')}</span>
                      )}
                    </button>
                  </th>
                  {QuestionTypeSchema.options.map((type) => {
                    const value = count(category, type);
                    const selected = filters.category === category && filters.type === type;
                    return (
                      <td key={type} className="p-0">
                        <button
                          type="button"
                          onClick={() => pick(category, type)}
                          aria-pressed={selected}
                          aria-label={`${t(`category.${category}`)}, ${t(`type.${type}`)}: ${value}`}
                          className={`h-9 w-full rounded-[10px] text-center transition-colors ${cellClass(value, selected)}`}
                        >
                          {value || '–'}
                        </button>
                      </td>
                    );
                  })}
                  <td className="sv-muted px-2 text-center">{total}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function QuestionList({
  questions,
  topics,
  filters,
  onChange,
  onEdit,
}: {
  questions: Question[];
  topics: QuestionBank['topics'];
  filters: Filters;
  onChange: (filters: Filters) => void;
  onEdit: (question: Question) => void;
}) {
  const { t } = useI18n();
  const update = useUpdateQuestion();
  const search = filters.search.trim().toLowerCase();
  const matching = questions.filter(
    (question) =>
      (filters.archived || !question.archivedAt) &&
      (!filters.category || question.category === filters.category) &&
      (!filters.type || question.type === filters.type) &&
      (!filters.narrator || question.narrator === filters.narrator) &&
      (!filters.usage || (filters.usage === 'reserve') === isReserve(question)) &&
      (!filters.reserveFor || (isReserve(question) && reserveKey(question) === filters.reserveFor)) &&
      (!filters.translation ||
        translationLocales(question.locale).some(
          (locale) => translationState(question, locale) === filters.translation,
        )) &&
      (!search || question.text.toLowerCase().includes(search)),
  );
  // Reservespørgsmål uden ledetråde blandt dem, de andre filtre viser: tallet
  // på knappen ved sammentællingen, og dem et tryk på den viser.
  const lacking = matching.filter((question) => missingPrompts(question).length > 0);
  const shown = filters.missingPrompts ? lacking : matching;
  const filtered =
    search ||
    filters.category ||
    filters.type ||
    filters.narrator ||
    filters.translation ||
    filters.missingPrompts ||
    filters.usage ||
    filters.reserveFor ||
    filters.archived;
  const active = questions.filter((question) => !question.archivedAt);
  const [reserveTopic, reserveQuestion] = filters.reserveFor?.split(':') ?? [];

  return (
    <Card>
      <div className="mb-4">
        <FilterChips<Usage>
          label={t('questions.usage')}
          value={filters.usage}
          onChange={(usage) => onChange({ ...filters, usage, reserveFor: undefined })}
          options={[
            { value: undefined, label: t('questions.usageAll') },
            {
              value: 'reserve',
              label: (
                <Spaced>
                  {t('questions.usageReserve')}
                  {active.filter(isReserve).length}
                </Spaced>
              ),
            },
            {
              value: 'unused',
              label: (
                <Spaced>
                  {t('questions.usageUnused')}
                  {active.filter((question) => !isReserve(question)).length}
                </Spaced>
              ),
            },
          ]}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-56 flex-1">
          <span className="sr-only">{t('questions.search')}</span>
          <SearchIcon className="pointer-events-none absolute left-4 top-1/2 z-10 size-[18px] -translate-y-1/2 opacity-70" />
          <input
            type="search"
            value={filters.search}
            onChange={(event) => onChange({ ...filters, search: event.target.value })}
            placeholder={t('questions.search')}
            className="input input-lg w-full pl-11"
          />
        </label>
        <select
          value={filters.narrator ?? ''}
          onChange={(event) =>
            onChange({ ...filters, narrator: (event.target.value || undefined) as Narrator })
          }
          aria-label={t('editor.narrator')}
          className="select select-lg w-full shrink-0 sm:w-52"
        >
          <option value="">{t('questions.narratorAll')}</option>
          {NarratorSchema.options.map((option) => (
            <option key={option} value={option}>
              {t(`narrator.${option}`)}
            </option>
          ))}
        </select>
        <select
          aria-label={t('translation.section')}
          className="select select-lg w-full shrink-0 sm:w-52"
          value={filters.translation ?? ''}
          onChange={(event) =>
            onChange({
              ...filters,
              translation: (event.target.value || undefined) as TranslationState,
            })
          }
        >
          <option value="">{t('translation.filter')}</option>
          {(['missing', 'machine', 'stale', 'reviewed'] as const).map((state) => (
            <option key={state} value={state}>
              {t(`translation.state.${state}`)}
            </option>
          ))}
        </select>
        <label className="inline-flex h-12 items-center gap-2 px-2 text-[15px]">
          <input
            type="checkbox"
            checked={filters.archived}
            onChange={(event) => onChange({ ...filters, archived: event.target.checked })}
            className="checkbox checkbox-sm"
          />
          {t('questions.showArchived')}
        </label>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2 text-[15px]">
        <span className="sv-muted">
          {t('questions.count', { count: shown.length })}
        </span>
        {/* Står her kun, når nogen mangler ledetråde, eller filteret er slået til. */}
        {(lacking.length > 0 || filters.missingPrompts) && (
          <button
            type="button"
            onClick={() => onChange({ ...filters, missingPrompts: !filters.missingPrompts })}
            aria-pressed={filters.missingPrompts}
            className="inline-flex h-7 items-center whitespace-nowrap rounded-full bg-base-300 px-3 text-sm font-medium transition-colors hover:bg-base-content/20 aria-pressed:bg-primary aria-pressed:text-primary-content"
          >
            {t('questions.missingPromptsCount', { count: lacking.length })}
          </button>
        )}
        {reserveTopic && (
          <span className={`${badgeClass} bg-primary font-medium text-primary-content`}>
            <Spaced>
              {t('questions.reserve', {
                topic: topics.find((topic) => topic.key === reserveTopic)?.title ?? reserveTopic,
              })}
              {t('questions.reserveQuestion', { n: Number(reserveQuestion) + 1 })}
            </Spaced>
          </span>
        )}
        {filters.category && (
          <span className={`${badgeClass} bg-primary font-medium text-primary-content`}>
            {t(`category.${filters.category}`)}
          </span>
        )}
        {filters.type && (
          <span className={`${badgeClass} bg-primary font-medium text-primary-content`}>
            {t(`type.${filters.type}`)}
          </span>
        )}
        {filtered && (
          <button
            type="button"
            onClick={() => onChange(NO_FILTERS)}
            className="px-1 underline underline-offset-4 hover:opacity-80"
          >
            {t('questions.clearFilters')}
          </button>
        )}
      </div>

      {shown.length === 0 ? (
        <p className="sv-muted py-10 text-center">
          {t('questions.empty')}
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-base-300 border-t border-base-300">
          {shown.map((question) => (
            <li
              key={question.id}
              className={
                question.archivedAt
                  ? 'group flex flex-wrap items-start gap-x-4 gap-y-3 py-4 opacity-60'
                  : 'group flex flex-wrap items-start gap-x-4 gap-y-3 py-4'
              }
            >
              <button
                type="button"
                onClick={() => onEdit(question)}
                className="min-w-0 flex-1 basis-72 text-left text-[17px] leading-snug hover:opacity-80"
              >
                <QuestionText text={question.text} />
                {question.translations.map((translation) => (
                  <span
                    key={translation.locale}
                    lang={translation.locale}
                    className="sv-muted mt-1 block text-[15px]"
                  >
                    <QuestionText text={translation.text} />
                  </span>
                ))}
              </button>
              <div className="flex flex-wrap items-center gap-1.5">
                {translationLocales(question.locale).map((locale) => {
                  const state = translationState(question, locale);
                  return (
                    <span
                      key={locale}
                      title={t(`translation.state.${state}`)}
                      className={`${badgeClass} ${stateClass[state]}`}
                    >
                      <Spaced>
                        {locale.toUpperCase()}
                        {t(`translation.state.${state}`)}
                      </Spaced>
                    </span>
                  );
                })}
                {!filters.category && (
                  <span className={`${badgeClass} border border-base-300`}>
                    {t(`category.${question.category}`)}
                  </span>
                )}
                <span className={`${badgeClass} bg-base-300`}>
                  {t(`type.${question.type}`)}
                </span>
                <span className={`${badgeClass} bg-base-300`}>
                  {t(`narrator.${question.narrator}`)}
                </span>
                {/* Reserve til et hovedspørgsmål i interviewet. */}
                {question.topicKey && question.topicQuestion !== null && (
                  <span className={`${badgeClass} bg-base-300`}>
                    <Spaced>
                      {t('questions.reserve', {
                        topic: topics.find((topic) => topic.key === question.topicKey)?.title ?? question.topicKey,
                      })}
                      {t('questions.reserveQuestion', { n: question.topicQuestion + 1 })}
                    </Spaced>
                  </span>
                )}
                <MissingPromptsBadge question={question} />
                {!isReserve(question) && !question.archivedAt && (
                  <span className={`${badgeClass} border border-dashed border-base-content/40`}>
                    {t('questions.unused')}
                  </span>
                )}
                {question.archivedAt && (
                  <span className={`${badgeClass} border border-dashed border-base-content`}>
                    {t('questions.archived')}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onEdit(question)}
                  className="btn btn-ghost btn-sm h-9 font-normal"
                >
                  {t('questions.edit')}
                </button>
                <button
                  type="button"
                  disabled={update.isPending}
                  onClick={() =>
                    update.mutate({ id: question.id, input: { archived: !question.archivedAt } })
                  }
                  className="btn btn-ghost btn-sm h-9 font-normal"
                >
                  {t(question.archivedAt ? 'questions.restore' : 'questions.archive')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// Stiplet mærkat på et reservespørgsmål uden ledetråde, ligesom "Mangler" for
// en oversættelse. Har kildeteksten ledetråde, og mangler kun en oversættelse
// dem, står sproget på.
function MissingPromptsBadge({ question }: { question: Question }) {
  const { t } = useI18n();
  const locales = missingPrompts(question);
  if (locales.length === 0) return null;
  return (
    <span className={`${badgeClass} ${stateClass.missing}`}>
      <Spaced>
        {t('questions.missingPrompts')}
        {!locales.includes(question.locale) && locales.map((locale) => locale.toUpperCase()).join(', ')}
      </Spaced>
    </span>
  );
}

const STEPS = [1, 2, 3, 4, 5] as const;

function FollowUpLadder({ followUps }: { followUps: FollowUp[] }) {
  const { t } = useI18n();
  return (
    <Card title={t('questions.followUps')}>
      <p className="sv-muted -mt-2 mb-5 text-[15px]">{t('questions.followUpsHint')}</p>
      <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {STEPS.map((step) => (
          <li
            key={step}
            className="flex flex-col gap-3 rounded-2xl border border-base-300 bg-base-100 p-4"
          >
            <p className="flex items-center gap-2 text-sm font-bold">
              <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-[13px] text-primary-content">
                {step}
              </span>
              {t(`questions.step.${step}`)}
            </p>
            <ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-snug">
              {followUps
                .filter((followUp) => followUp.step === step)
                .map((followUp) => (
                  <li key={followUp.id}>
                    {followUp.text}
                    {followUp.translations.map((translation) => (
                      <span
                        key={translation.locale}
                        lang={translation.locale}
                        className="sv-muted block text-[13px]"
                      >
                        {translation.text}
                      </span>
                    ))}
                  </li>
                ))}
            </ul>
          </li>
        ))}
      </ol>
    </Card>
  );
}
