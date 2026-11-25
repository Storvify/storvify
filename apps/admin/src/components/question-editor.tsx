import {
  useCreateQuestion,
  useRetranslateQuestion,
  useUpdateQuestion,
  useUpdateTranslation,
} from '@storvify/api-client';
import {
  NarratorSchema,
  QUESTION_PROMPTS_MAX,
  QUESTION_VARIABLES,
  LATER_QUESTION_CATEGORIES,
  QuestionCategorySchema,
  QuestionTypeSchema,
  sameVariables,
  translationLocales,
  type Locale,
  type Narrator,
  type Question,
  type QuestionBank,
  type QuestionCategory,
  type QuestionType,
} from '@storvify/shared';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/i18n';
import { questionHints } from '../lib/question-hints';
import { useScrollLock } from '../lib/use-scroll-lock';
import { stateClass, translationState } from '../lib/translation-state';
import { CloseIcon, InfoIcon, SpeakerIcon, WarningIcon } from './icons';
import { alertClass, badgeClass, softButton } from './support-parts';
import { QuestionText } from './question-text';

export type EditorTarget =
  | { mode: 'new'; category?: QuestionCategory; type?: QuestionType }
  | { mode: 'edit'; question: Question };

const field = 'textarea w-full text-base';

// Ledetrådene skrives én pr. linje. Tomme linjer tæller ikke.
const toLines = (prompts: readonly string[]) => prompts.join('\n');
const fromLines = (value: string) =>
  value
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '');
// Højst tre, hver 3-150 tegn og uden variabler (QuestionPromptsSchema i shared).
const promptsValid = (prompts: readonly string[]) =>
  prompts.length <= QUESTION_PROMPTS_MAX &&
  prompts.every((p) => p.length >= 3 && p.length <= 150 && !/\{[^{}]+\}/.test(p));

// Hints, der stopper gem eller peger på en dublet, vises som advarsler.
function blocking(kind: string) {
  return kind === 'unknownVariable' || kind === 'duplicate';
}

// Sidepanel til nyt eller rettet spørgsmål. Variablerne fremhæves, mens man
// skriver, forhåndsvisningen udfylder dem, og hints fanger dubletter og
// dobbeltspørgsmål, før spørgsmålet gemmes.
export function QuestionEditor({
  target,
  bank,
  topics,
  onClose,
}: {
  target: EditorTarget;
  bank: Question[];
  // Emnekatalogets hovedspørgsmål, som spørgsmålet kan være reserve til.
  topics: QuestionBank['topics'];
  onClose: () => void;
}) {
  const { t } = useI18n();
  const editing = target.mode === 'edit' ? target.question : undefined;
  const [text, setText] = useState(editing?.text ?? '');
  const [category, setCategory] = useState<QuestionCategory>(
    editing?.category ?? (target.mode === 'new' ? target.category : undefined) ?? 'childhood',
  );
  const [type, setType] = useState<QuestionType>(
    editing?.type ?? (target.mode === 'new' ? target.type : undefined) ?? 'episode',
  );
  const [narrator, setNarrator] = useState<Narrator>(editing?.narrator ?? 'self');
  // "<emne>:<nummer>" for et reservespørgsmål, ellers tom.
  const [reserveFor, setReserveFor] = useState(
    editing?.topicKey && editing.topicQuestion !== null ? `${editing.topicKey}:${editing.topicQuestion}` : '',
  );
  const [promptLines, setPromptLines] = useState(toLines(editing?.prompts ?? []));
  const prompts = fromLines(promptLines);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const create = useCreateQuestion();
  const update = useUpdateQuestion();
  const pending = create.isPending || update.isPending;
  const failed = create.isError || update.isError;
  useScrollLock();

  useEffect(() => {
    textRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const hints = questionHints(text, bank, editing?.id);
  const blocked =
    text.trim().length < 3 ||
    hints.some((hint) => hint.kind === 'unknownVariable') ||
    !promptsValid(prompts);

  // Variablen sættes ind, hvor markøren står.
  function insert(name: string) {
    const el = textRef.current;
    const token = `{${name}}`;
    const start = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? text.length;
    setText(text.slice(0, start) + token + text.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + token.length, start + token.length);
    });
  }

  function save() {
    const [topicKey, topicQuestion] = reserveFor ? reserveFor.split(':') : [];
    const input = {
      text: text.trim(),
      category,
      type,
      narrator,
      topicKey: topicKey ?? null,
      topicQuestion: topicQuestion === undefined ? null : Number(topicQuestion),
      prompts,
    };
    const options = { onSuccess: onClose };
    if (editing) update.mutate({ id: editing.id, input }, options);
    else create.mutate(input, options);
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="presentation">
      <div className="sv-overlay absolute inset-0" onClick={onClose} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="editor-title"
        className="relative flex h-full w-full max-w-xl flex-col bg-base-100 shadow-[-24px_0_48px_-16px_var(--sv-shadow)]"
      >
        <header className="flex items-center justify-between border-b border-base-300 px-5 py-4 sm:px-7">
          <h2 id="editor-title" className="text-[22px] font-bold">
            {t(editing ? 'editor.edit' : 'editor.new')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('editor.close')}
            className="btn btn-circle border-0 bg-base-200 hover:bg-base-300"
          >
            <CloseIcon className="size-5" />
          </button>
        </header>

        <div className="flex-1 space-y-7 overflow-y-auto px-5 py-6 sm:px-7">
          <div>
            <div className="flex items-baseline justify-between">
              <label htmlFor="question-text" className="text-[15px] font-medium">
                {t('editor.text')}
              </label>
              <span className="sv-muted text-[13px] tabular-nums">
                {t('editor.chars', { count: text.length })}
              </span>
            </div>
            <textarea
              id="question-text"
              ref={textRef}
              value={text}
              maxLength={300}
              onChange={(event) => setText(event.target.value)}
              rows={3}
              className={`${field} mt-2 text-lg leading-relaxed`}
            />
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="sv-muted mr-1 text-sm">
                {t('editor.insert')}
              </span>
              {QUESTION_VARIABLES.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => insert(name)}
                  className="inline-flex h-9 items-center rounded-full border border-base-300 bg-base-200 px-3 font-mono text-sm hover:bg-base-300"
                >
                  {`{${name}}`}
                </button>
              ))}
            </div>
          </div>

          {text.trim() && (
            <figure className="rounded-[20px] border border-base-300 bg-base-200 p-5">
              <figcaption className="sv-eyebrow flex items-center gap-2">
                <SpeakerIcon className="size-4" />
                {t('editor.preview')}
              </figcaption>
              <p className="mt-2 text-xl leading-snug">
                <QuestionText text={text} sample />
              </p>
            </figure>
          )}

          {hints.length > 0 && (
            <ul className="space-y-2" aria-live="polite">
              {hints.map((hint) => (
                <li
                  key={hint.kind}
                  className={`flex items-start gap-2.5 rounded-xl px-4 py-3 text-[15px] leading-normal ${
                    blocking(hint.kind) ? 'border border-dashed border-secondary' : 'bg-base-300'
                  }`}
                >
                  {blocking(hint.kind) ? (
                    <WarningIcon className="mt-0.5 size-[18px] shrink-0 text-secondary" />
                  ) : (
                    <InfoIcon className="mt-0.5 size-[18px] shrink-0" />
                  )}
                  <span>
                  {hint.kind === 'unknownVariable' &&
                    t('editor.unknownVariable', {
                      names: hint.names.map((name) => `{${name}}`).join(', '),
                      allowed: QUESTION_VARIABLES.map((name) => `{${name}}`).join(', '),
                    })}
                  {hint.kind === 'duplicate' &&
                    t('editor.duplicate', { category: t(`category.${hint.question.category}`) })}
                  {hint.kind === 'similar' && t('editor.similar', { text: hint.question.text })}
                  {hint.kind === 'double' && t('editor.double')}
                  {hint.kind === 'why' && t('editor.why')}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <div>
            <label htmlFor="question-category" className="text-[15px] font-medium">
              {t('editor.category')}
            </label>
            <select
              id="question-category"
              value={category}
              onChange={(event) => setCategory(event.target.value as QuestionCategory)}
              className="select select-lg mt-2 w-full"
            >
              {QuestionCategorySchema.options.map((option) => (
                <option key={option} value={option}>
                  {t(`category.${option}`)}
                  {LATER_QUESTION_CATEGORIES.includes(option) && ` (${t('category.later')})`}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="question-reserve" className="text-[15px] font-medium">
              {t('editor.reserve')}
            </label>
            <select
              id="question-reserve"
              value={reserveFor}
              onChange={(event) => setReserveFor(event.target.value)}
              className="select select-lg mt-2 w-full"
            >
              <option value="">{t('editor.reserveNone')}</option>
              {topics.map((topic) => (
                <optgroup key={topic.key} label={topic.title}>
                  {topic.questions.map((question, i) => (
                    <option key={i} value={`${topic.key}:${i}`}>
                      {t('editor.reserveQuestion', { n: i + 1, text: question })}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <p className="sv-muted mt-2 text-sm">{t('editor.reserveHelp')}</p>
          </div>

          {reserveFor && (
            <div>
              <label htmlFor="question-prompts" className="text-[15px] font-medium">
                {t('editor.prompts')}
              </label>
              <textarea
                id="question-prompts"
                value={promptLines}
                onChange={(event) => setPromptLines(event.target.value)}
                rows={QUESTION_PROMPTS_MAX}
                className={`${field} mt-2 leading-relaxed`}
              />
              <p
                className={`mt-2 text-sm ${promptsValid(prompts) ? 'sv-muted' : 'text-secondary'}`}
                role={promptsValid(prompts) ? undefined : 'alert'}
              >
                {t('editor.promptsHelp', { max: QUESTION_PROMPTS_MAX })}
              </p>
            </div>
          )}

          <fieldset>
            <legend className="text-[15px] font-medium">{t('editor.type')}</legend>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {QuestionTypeSchema.options.map((option) => (
                <label
                  key={option}
                  className="inline-flex h-10 cursor-pointer items-center justify-center rounded-selector border border-base-300 bg-base-200 px-3.5 text-[15px] has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:font-medium has-[:checked]:text-primary-content has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-base-content"
                >
                  <input
                    type="radio"
                    name="question-type"
                    value={option}
                    checked={type === option}
                    onChange={() => setType(option)}
                    className="sr-only"
                  />
                  {t(`type.${option}`)}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-[15px] font-medium">{t('editor.narrator')}</legend>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              {NarratorSchema.options.map((option) => (
                <label
                  key={option}
                  className="inline-flex h-10 cursor-pointer items-center justify-center rounded-selector border border-base-300 bg-base-200 px-3.5 text-[15px] has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:font-medium has-[:checked]:text-primary-content has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-base-content"
                >
                  <input
                    type="radio"
                    name="question-narrator"
                    value={option}
                    checked={narrator === option}
                    onChange={() => setNarrator(option)}
                    className="sr-only"
                  />
                  {t(`narrator.${option}`)}
                </label>
              ))}
            </div>
          </fieldset>

          <section>
            <h3 className="text-[15px] font-medium">{t('translation.section')}</h3>
            {editing ? (
              <div className="mt-2 space-y-3">
                {translationLocales(editing.locale).map((locale) => (
                  // Nøglen skifter med teksten, så en ny oversættelse fra serveren
                  // erstatter feltet.
                  <TranslationField
                    key={`${locale}:${JSON.stringify(editing.translations.find((tr) => tr.locale === locale) ?? null)}`}
                    question={editing}
                    locale={locale}
                  />
                ))}
              </div>
            ) : (
              <p className="sv-muted mt-1 text-[15px]">
                {t('translation.newHint')}
              </p>
            )}
          </section>
        </div>

        <footer className="space-y-3 border-t border-base-300 bg-base-100 px-5 py-4 sm:px-7">
          {failed && (
            <p role="alert" className={alertClass}>
              {t('editor.saveError')}
            </p>
          )}
          <button
            type="button"
            onClick={save}
            disabled={blocked || pending}
            className="btn btn-primary btn-lg btn-block"
          >
            {t('editor.save')}
          </button>
        </footer>
      </aside>
    </div>
  );
}

// Én oversættelse med status. Rettes den, gemmes den som gennemlæst; "Oversæt
// igen" laver et nyt DeepL-udkast, også over en gennemlæst tekst.
function TranslationField({ question, locale }: { question: Question; locale: Locale }) {
  const { t } = useI18n();
  const current = question.translations.find((translation) => translation.locale === locale);
  const [text, setText] = useState(current?.text ?? '');
  const [promptLines, setPromptLines] = useState(toLines(current?.prompts ?? []));
  const prompts = fromLines(promptLines);
  const save = useUpdateTranslation();
  const retranslate = useRetranslateQuestion();
  const state = translationState(question, locale);
  const pending = save.isPending || retranslate.isPending;
  const changed =
    text.trim() !== (current?.text ?? '') || toLines(prompts) !== toLines(current?.prompts ?? []);
  const id = `translation-${locale}`;

  return (
    <div className="rounded-[20px] border border-base-300 bg-base-200 p-4">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-[15px]">
          {t(`locale.${locale}`)}
        </label>
        <span className={`${badgeClass} ${stateClass[state]}`}>
          {t(`translation.state.${state}`)}
        </span>
      </div>
      {state === 'stale' && (
        <p className="sv-muted mt-1.5 text-sm">
          {t('translation.staleHint')}
        </p>
      )}
      <textarea
        id={id}
        lang={locale}
        value={text}
        maxLength={300}
        rows={2}
        onChange={(event) => setText(event.target.value)}
        className={`${field} mt-2 leading-relaxed`}
      />
      {/* Ledetrådene på sproget, én pr. linje. Kun når kilden har nogen. */}
      {question.prompts.length > 0 && (
        <>
          <label htmlFor={`${id}-prompts`} className="sv-muted mt-3 block text-sm">
            {t('editor.prompts')}
          </label>
          <textarea
            id={`${id}-prompts`}
            lang={locale}
            value={promptLines}
            rows={question.prompts.length}
            onChange={(event) => setPromptLines(event.target.value)}
            className={`${field} mt-1.5 leading-relaxed`}
          />
        </>
      )}
      {(save.isError || retranslate.isError) && (
        <p role="alert" className={`${alertClass} mt-2`}>
          {t('translation.error')}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => retranslate.mutate({ id: question.id, locale })}
          disabled={pending}
          className="btn btn-ghost font-normal"
        >
          {t('translation.retranslate')}
        </button>
        <button
          type="button"
          onClick={() =>
            save.mutate({
              id: question.id,
              locale,
              input: { text: text.trim(), ...(question.prompts.length > 0 ? { prompts } : {}) },
            })
          }
          disabled={
            pending ||
            text.trim().length < 3 ||
            !promptsValid(prompts) ||
            !sameVariables(question.text, text) ||
            (!changed && state === 'reviewed')
          }
          className={softButton}
        >
          {t('translation.approve')}
        </button>
      </div>
    </div>
  );
}
