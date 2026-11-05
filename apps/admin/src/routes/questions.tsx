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
  QuestionCategorySchema,
  QuestionTypeSchema,
  translationLocales,
  type FollowUp,
  type Narrator,
  type Question,
  type QuestionCategory,
  type QuestionType,
} from '@storvify/shared';
import { useCallback, useMemo, useState } from 'react';
import { Card } from '../components/card';
import { PlusIcon, SearchIcon } from '../components/icons';
import { QuestionEditor, type EditorTarget } from '../components/question-editor';
import { QuestionText } from '../components/question-text';
import { useI18n } from '../i18n/i18n';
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
  archived: boolean;
};

const NO_FILTERS: Filters = { search: '', archived: false };

// Spørgsmålsbanken (docs/BOOK_PIPELINE.md). Øverst dækningskortet: kategorier
// mod typer, så huller i banken ses med det samme, og et klik filtrerer listen.
// Nye og rettede spørgsmål laves i et sidepanel. Banken hentes hel og filtreres
// her, fordi den kun er nogle hundrede rækker.
export function Questions() {
  const { t } = useI18n();
  const bank = useQuestionBank();
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [editor, setEditor] = useState<EditorTarget | null>(null);
  const closeEditor = useCallback(() => setEditor(null), []);

  if (bank.isPending) {
    return <p className="text-sm text-stone-500 dark:text-stone-400">{t('questions.loading')}</p>;
  }
  if (bank.error) {
    const forbidden = bank.error instanceof ApiError && bank.error.status === 403;
    return (
      <Card>
        <p className="text-sm">{t(forbidden ? 'questions.forbidden' : 'questions.error')}</p>
      </Card>
    );
  }

  const { questions, followUps } = bank.data;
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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t('questions.title')}</h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            {t('questions.summary', {
              active: active.length,
              categories: new Set(active.map((question) => question.category)).size,
              archived: questions.length - active.length,
            })}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditor({ mode: 'new', category: filters.category, type: filters.type })}
          className="inline-flex items-center gap-2 rounded-full bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-white"
        >
          <PlusIcon className="size-4" />
          {t('questions.new')}
        </button>
      </div>

      <TranslationBar
        missing={active.filter(needsTranslation).length + followUps.filter(needsTranslation).length}
      />

      <CoverageMatrix questions={active} filters={filters} onChange={setFilters} />

      <QuestionList
        questions={questions}
        filters={filters}
        onChange={setFilters}
        onEdit={(question) => setEditor({ mode: 'edit', question })}
      />

      <FollowUpLadder followUps={followUps} />

      {target && <QuestionEditor target={target} bank={questions} onClose={closeEditor} />}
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
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-white px-4 py-3 text-sm ring-1 ring-stone-900/5 dark:bg-stone-900 dark:ring-white/10">
      {usage.data && (
        <div className="flex min-w-56 flex-1 items-center gap-3">
          <div
            className="h-1.5 w-28 overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800"
            aria-hidden
          >
            <div
              className="h-full rounded-full bg-blue-500"
              style={{ width: `${Math.min(share * 100, 100)}%` }}
            />
          </div>
          <span className="tabular-nums text-stone-600 dark:text-stone-300">
            {t('translation.usage', {
              used: number.format(usage.data.characterCount),
              limit: number.format(usage.data.characterLimit),
            })}
          </span>
        </div>
      )}
      {translate.data && (
        <span className="text-stone-500 dark:text-stone-400" aria-live="polite">
          {translate.data.failed
            ? t('translation.resultFailed', translate.data)
            : t('translation.result', translate.data)}
        </span>
      )}
      <button
        type="button"
        onClick={() => translate.mutate(undefined)}
        disabled={missing === 0 || translate.isPending}
        className="ml-auto rounded-full px-3 py-1.5 font-medium ring-1 ring-stone-200 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40 dark:ring-stone-700 dark:hover:bg-stone-800"
      >
        {translate.isPending
          ? t('translation.translating')
          : t('translation.translateMissing', { count: missing })}
      </button>
    </div>
  );
}

// Celler farves efter antal, så tynde områder springer i øjnene. Tomme celler
// er stiplede: der mangler et spørgsmål af den type i kategorien.
function cellClass(count: number, selected: boolean) {
  if (selected) return 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900';
  if (count === 0)
    return 'border border-dashed border-stone-200 text-stone-300 hover:bg-stone-100 dark:border-stone-800 dark:text-stone-600 dark:hover:bg-stone-800/60';
  if (count === 1)
    return 'bg-blue-50 text-blue-900 hover:bg-blue-100 dark:bg-blue-500/10 dark:text-blue-100';
  if (count <= 3)
    return 'bg-blue-100 text-blue-900 hover:bg-blue-200 dark:bg-blue-500/25 dark:text-blue-50';
  return 'bg-blue-300 text-blue-950 hover:bg-blue-400 dark:bg-blue-500/50 dark:text-white';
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
    <Card title={t('questions.matrix')}>
      <p className="-mt-2 mb-4 text-sm text-stone-500 dark:text-stone-400">
        {t('questions.matrixHint')}
      </p>
      <div className="-mx-5 overflow-x-auto px-5">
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
                    className="w-full truncate rounded-md px-1 py-0.5 text-xs text-stone-500 hover:text-stone-900 aria-pressed:font-semibold aria-pressed:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100 dark:aria-pressed:text-stone-100"
                  >
                    {t(`type.${type}`)}
                  </button>
                </th>
              ))}
              <th scope="col" className="px-1 pb-1 text-xs font-normal text-stone-400">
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
                      className="w-full truncate rounded-md px-2 py-1 text-left text-stone-700 hover:bg-stone-100 aria-pressed:bg-stone-900 aria-pressed:text-white dark:text-stone-300 dark:hover:bg-stone-800/60 dark:aria-pressed:bg-stone-100 dark:aria-pressed:text-stone-900"
                    >
                      {t(`category.${category}`)}
                      {LATER_QUESTION_CATEGORIES.includes(category) && (
                        <span className="ml-1.5 text-xs opacity-60">{t('category.later')}</span>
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
                          className={`h-9 w-full rounded-lg text-center transition-colors ${cellClass(value, selected)}`}
                        >
                          {value || '·'}
                        </button>
                      </td>
                    );
                  })}
                  <td className="px-2 text-center text-stone-500 dark:text-stone-400">{total}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function QuestionList({
  questions,
  filters,
  onChange,
  onEdit,
}: {
  questions: Question[];
  filters: Filters;
  onChange: (filters: Filters) => void;
  onEdit: (question: Question) => void;
}) {
  const { t } = useI18n();
  const update = useUpdateQuestion();
  const search = filters.search.trim().toLowerCase();
  const shown = questions.filter(
    (question) =>
      (filters.archived || !question.archivedAt) &&
      (!filters.category || question.category === filters.category) &&
      (!filters.type || question.type === filters.type) &&
      (!filters.narrator || question.narrator === filters.narrator) &&
      (!filters.translation ||
        translationLocales(question.locale).some(
          (locale) => translationState(question, locale) === filters.translation,
        )) &&
      (!search || question.text.toLowerCase().includes(search)),
  );
  const filtered =
    search ||
    filters.category ||
    filters.type ||
    filters.narrator ||
    filters.translation ||
    filters.archived;

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-56 flex-1">
          <span className="sr-only">{t('questions.search')}</span>
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={filters.search}
            onChange={(event) => onChange({ ...filters, search: event.target.value })}
            placeholder={t('questions.search')}
            className="w-full rounded-full bg-stone-50 py-2 pl-9 pr-3 text-sm ring-1 ring-stone-200 focus:outline-none focus:ring-2 focus:ring-stone-900 dark:bg-stone-950 dark:ring-stone-700 dark:focus:ring-stone-100"
          />
        </label>
        <select
          value={filters.narrator ?? ''}
          onChange={(event) =>
            onChange({ ...filters, narrator: (event.target.value || undefined) as Narrator })
          }
          aria-label={t('editor.narrator')}
          className="select w-48 shrink-0 rounded-full"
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
          className="select w-48 shrink-0 rounded-full"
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
        <label className="inline-flex items-center gap-2 px-2 text-sm text-stone-600 dark:text-stone-300">
          <input
            type="checkbox"
            checked={filters.archived}
            onChange={(event) => onChange({ ...filters, archived: event.target.checked })}
            className="size-4 accent-stone-900 dark:accent-stone-100"
          />
          {t('questions.showArchived')}
        </label>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-stone-500 dark:text-stone-400">
          {t('questions.count', { count: shown.length })}
        </span>
        {filters.category && (
          <span className="rounded-full bg-stone-100 px-2.5 py-0.5 dark:bg-stone-800">
            {t(`category.${filters.category}`)}
          </span>
        )}
        {filters.type && (
          <span className="rounded-full bg-stone-100 px-2.5 py-0.5 dark:bg-stone-800">
            {t(`type.${filters.type}`)}
          </span>
        )}
        {filtered && (
          <button
            type="button"
            onClick={() => onChange(NO_FILTERS)}
            className="text-stone-500 underline-offset-2 hover:text-stone-900 hover:underline dark:text-stone-400 dark:hover:text-stone-100"
          >
            {t('questions.clearFilters')}
          </button>
        )}
      </div>

      {shown.length === 0 ? (
        <p className="py-10 text-center text-sm text-stone-500 dark:text-stone-400">
          {t('questions.empty')}
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-stone-100 dark:divide-stone-800">
          {shown.map((question) => (
            <li
              key={question.id}
              className={
                question.archivedAt
                  ? 'group flex flex-wrap items-start gap-x-4 gap-y-2 py-3 opacity-50'
                  : 'group flex flex-wrap items-start gap-x-4 gap-y-2 py-3'
              }
            >
              <button
                type="button"
                onClick={() => onEdit(question)}
                className="min-w-0 flex-1 basis-72 text-left text-[15px] leading-snug hover:text-stone-600 dark:hover:text-stone-300"
              >
                <QuestionText text={question.text} />
                {question.translations.map((translation) => (
                  <span
                    key={translation.locale}
                    lang={translation.locale}
                    className="mt-1 block text-sm text-stone-500 dark:text-stone-400"
                  >
                    <QuestionText text={translation.text} />
                  </span>
                ))}
              </button>
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {translationLocales(question.locale).map((locale) => {
                  const state = translationState(question, locale);
                  return (
                    <span
                      key={locale}
                      title={t(`translation.state.${state}`)}
                      className={`rounded-full px-2 py-0.5 ${stateClass[state]}`}
                    >
                      {locale.toUpperCase()} · {t(`translation.state.${state}`)}
                    </span>
                  );
                })}
                {!filters.category && (
                  <span className="rounded-full px-2 py-0.5 text-stone-500 ring-1 ring-stone-200 dark:text-stone-400 dark:ring-stone-700">
                    {t(`category.${question.category}`)}
                  </span>
                )}
                <span className="rounded-full bg-stone-100 px-2 py-0.5 dark:bg-stone-800">
                  {t(`type.${question.type}`)}
                </span>
                <span className="rounded-full bg-stone-100 px-2 py-0.5 dark:bg-stone-800">
                  {t(`narrator.${question.narrator}`)}
                </span>
                {question.archivedAt && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-900 dark:bg-amber-500/20 dark:text-amber-100">
                    {t('questions.archived')}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onEdit(question)}
                  className="rounded-full px-2 py-0.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
                >
                  {t('questions.edit')}
                </button>
                <button
                  type="button"
                  disabled={update.isPending}
                  onClick={() =>
                    update.mutate({ id: question.id, input: { archived: !question.archivedAt } })
                  }
                  className="rounded-full px-2 py-0.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900 disabled:opacity-40 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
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

const STEPS = [1, 2, 3, 4, 5] as const;

function FollowUpLadder({ followUps }: { followUps: FollowUp[] }) {
  const { t } = useI18n();
  return (
    <Card title={t('questions.followUps')}>
      <p className="-mt-2 mb-4 text-sm text-stone-500 dark:text-stone-400">
        {t('questions.followUpsHint')}
      </p>
      <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {STEPS.map((step) => (
          <li
            key={step}
            className="rounded-xl bg-stone-50 p-3 ring-1 ring-stone-900/5 dark:bg-stone-950 dark:ring-white/10"
          >
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {step}. {t(`questions.step.${step}`)}
            </p>
            <ul className="mt-2 space-y-1.5 text-sm leading-snug">
              {followUps
                .filter((followUp) => followUp.step === step)
                .map((followUp) => (
                  <li key={followUp.id}>
                    {followUp.text}
                    {followUp.translations.map((translation) => (
                      <span
                        key={translation.locale}
                        lang={translation.locale}
                        className="block text-xs text-stone-500 dark:text-stone-400"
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
