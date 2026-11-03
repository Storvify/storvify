import { useCreateQuestion, useUpdateQuestion } from '@storvify/api-client';
import {
  NarratorSchema,
  QUESTION_VARIABLES,
  QuestionCategorySchema,
  QuestionTypeSchema,
  type Narrator,
  type Question,
  type QuestionCategory,
  type QuestionType,
} from '@storvify/shared';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/i18n';
import { questionHints } from '../lib/question-hints';
import { CloseIcon } from './icons';
import { QuestionText } from './question-text';

export type EditorTarget =
  | { mode: 'new'; category?: QuestionCategory; type?: QuestionType }
  | { mode: 'edit'; question: Question };

const field =
  'w-full rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-stone-200 focus:outline-none focus:ring-2 focus:ring-stone-900 dark:bg-stone-900 dark:ring-stone-700 dark:focus:ring-stone-100';

// Sidepanel til nyt eller rettet spørgsmål. Variablerne fremhæves, mens man
// skriver, forhåndsvisningen udfylder dem, og hints fanger dubletter og
// dobbeltspørgsmål, før spørgsmålet gemmes.
export function QuestionEditor({
  target,
  bank,
  onClose,
}: {
  target: EditorTarget;
  bank: Question[];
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
  const textRef = useRef<HTMLTextAreaElement>(null);
  const create = useCreateQuestion();
  const update = useUpdateQuestion();
  const pending = create.isPending || update.isPending;
  const failed = create.isError || update.isError;

  useEffect(() => {
    textRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const hints = questionHints(text, bank, editing?.id);
  const blocked = text.trim().length < 3 || hints.some((hint) => hint.kind === 'unknownVariable');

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
    const input = { text: text.trim(), category, type, narrator };
    const options = { onSuccess: onClose };
    if (editing) update.mutate({ id: editing.id, input }, options);
    else create.mutate(input, options);
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="presentation">
      <div className="absolute inset-0 bg-stone-950/20 dark:bg-black/50" onClick={onClose} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="editor-title"
        className="relative flex h-full w-full max-w-lg flex-col bg-stone-50 shadow-2xl dark:bg-stone-950"
      >
        <header className="flex items-center justify-between border-b border-stone-200/70 px-5 py-4 dark:border-stone-800">
          <h2 id="editor-title" className="text-lg font-semibold">
            {t(editing ? 'editor.edit' : 'editor.new')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('editor.close')}
            className="rounded-full p-2 text-stone-500 hover:bg-stone-100 hover:text-stone-900 dark:hover:bg-stone-800 dark:hover:text-stone-100"
          >
            <CloseIcon className="size-5" />
          </button>
        </header>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          <div>
            <div className="flex items-baseline justify-between">
              <label htmlFor="question-text" className="text-sm font-medium">
                {t('editor.text')}
              </label>
              <span className="text-xs tabular-nums text-stone-400">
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
              className={`${field} mt-2 resize-none text-base leading-relaxed`}
            />
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs text-stone-500 dark:text-stone-400">
                {t('editor.insert')}
              </span>
              {QUESTION_VARIABLES.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => insert(name)}
                  className="rounded-md bg-blue-50 px-1.5 py-0.5 font-mono text-xs text-blue-700 hover:bg-blue-100 dark:bg-blue-500/15 dark:text-blue-300 dark:hover:bg-blue-500/25"
                >
                  {`{${name}}`}
                </button>
              ))}
            </div>
          </div>

          {text.trim() && (
            <figure className="rounded-2xl bg-white p-4 ring-1 ring-stone-900/5 dark:bg-stone-900 dark:ring-white/10">
              <figcaption className="text-xs text-stone-500 dark:text-stone-400">
                {t('editor.preview')}
              </figcaption>
              <p className="mt-1.5 text-lg leading-snug">
                <QuestionText text={text} sample />
              </p>
            </figure>
          )}

          {hints.length > 0 && (
            <ul className="space-y-2" aria-live="polite">
              {hints.map((hint) => (
                <li
                  key={hint.kind}
                  className={
                    hint.kind === 'unknownVariable' || hint.kind === 'duplicate'
                      ? 'rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-500/10 dark:text-red-200'
                      : 'rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-100'
                  }
                >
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
                </li>
              ))}
            </ul>
          )}

          <div>
            <label htmlFor="question-category" className="text-sm font-medium">
              {t('editor.category')}
            </label>
            <select
              id="question-category"
              value={category}
              onChange={(event) => setCategory(event.target.value as QuestionCategory)}
              className={`${field} mt-2`}
            >
              {QuestionCategorySchema.options.map((option) => (
                <option key={option} value={option}>
                  {t(`category.${option}`)}
                </option>
              ))}
            </select>
          </div>

          <fieldset>
            <legend className="text-sm font-medium">{t('editor.type')}</legend>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {QuestionTypeSchema.options.map((option) => (
                <label
                  key={option}
                  className="cursor-pointer rounded-full px-3 py-1.5 text-sm ring-1 ring-stone-200 has-[:checked]:bg-stone-900 has-[:checked]:text-white has-[:checked]:ring-stone-900 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-stone-900 dark:ring-stone-700 dark:has-[:checked]:bg-stone-100 dark:has-[:checked]:text-stone-900"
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
            <legend className="text-sm font-medium">{t('editor.narrator')}</legend>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              {NarratorSchema.options.map((option) => (
                <label
                  key={option}
                  className="cursor-pointer rounded-xl px-3 py-2 text-center text-sm ring-1 ring-stone-200 has-[:checked]:bg-stone-900 has-[:checked]:text-white has-[:checked]:ring-stone-900 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-stone-900 dark:ring-stone-700 dark:has-[:checked]:bg-stone-100 dark:has-[:checked]:text-stone-900"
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
        </div>

        <footer className="space-y-3 border-t border-stone-200/70 px-5 py-4 dark:border-stone-800">
          {failed && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {t('editor.saveError')}
            </p>
          )}
          <button
            type="button"
            onClick={save}
            disabled={blocked || pending}
            className="w-full rounded-full bg-stone-900 px-6 py-3 text-sm font-medium text-white hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-white"
          >
            {t('editor.save')}
          </button>
        </footer>
      </aside>
    </div>
  );
}
