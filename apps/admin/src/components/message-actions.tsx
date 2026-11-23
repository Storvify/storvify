import { ApiError, useFeedbackFromMessage } from '@storvify/api-client';
import { FeedbackTopicSchema, type FeedbackTopic, type SupportMessage } from '@storvify/shared';
import { useEffect, useState, type FormEvent } from 'react';
import { useI18n } from '../i18n/i18n';
import { CloseIcon, CopyIcon, FeedbackIcon, MoreIcon } from './icons';
import { alertClass, chipClass } from './support-parts';

/**
 * Knappen ud for en besked i en sag, med det, man kan gøre med beskeden.
 * Vises ved hover på desktop og altid på en skærm uden hover.
 */
export function MessageActions({ message }: { message: SupportMessage }) {
  const { t } = useI18n();
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState(false);
  const customer = message.direction === 'in';

  // Menuen er en daisyUI-dropdown, der lukker, når fokus forlader den.
  const close = () => (document.activeElement as HTMLElement | null)?.blur();

  const copy = async () => {
    close();
    await navigator.clipboard.writeText(message.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <>
      <div className={`dropdown ${customer ? 'dropdown-start' : 'dropdown-end'}`}>
        <button
          type="button"
          tabIndex={0}
          aria-label={t('message.actions')}
          className="btn btn-circle btn-ghost btn-sm opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100"
        >
          <MoreIcon className="size-[18px]" />
        </button>
        <ul
          tabIndex={0}
          className="dropdown-content menu z-10 mt-1 w-56 rounded-box border border-base-300 bg-base-200 p-1.5 shadow-[0_12px_30px_-12px_var(--sv-shadow)]"
        >
          {customer &&
            (message.feedbackId ? (
              <li className="menu-disabled">
                <span>
                  <FeedbackIcon className="size-4" />
                  {t('message.feedbackCreated')}
                </span>
              </li>
            ) : (
              <li>
                <button
                  type="button"
                  onClick={() => {
                    close();
                    setCreating(true);
                  }}
                >
                  <FeedbackIcon className="size-4" />
                  {t('message.createFeedback')}
                </button>
              </li>
            ))}
          <li>
            <button type="button" onClick={() => void copy()}>
              <CopyIcon className="size-4" />
              {t('message.copy')}
            </button>
          </li>
        </ul>
      </div>
      {copied && (
        <span role="status" className="sv-muted self-center text-[13px]">
          {t('message.copied')}
        </span>
      )}
      {creating && <CreateFeedbackPanel message={message} onClose={() => setCreating(false)} />}
    </>
  );
}

/**
 * Opret feedback ud fra en kundes besked. Teksten er udfyldt med beskeden og
 * kan rettes, så kun det brugbare kommer med, uden navne og mail. En dialog
 * midt på skærmen, et ark fra bunden på mobil.
 */
function CreateFeedbackPanel({ message, onClose }: { message: SupportMessage; onClose: () => void }) {
  const { t } = useI18n();
  const create = useFeedbackFromMessage(message.id);
  const [text, setText] = useState(message.text);
  const [topics, setTopics] = useState<FeedbackTopic[]>([]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const toggle = (topic: FeedbackTopic) =>
    setTopics((current) => (current.includes(topic) ? current.filter((t) => t !== topic) : [...current, topic]));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (topics.length === 0 || !text.trim()) return;
    create.mutate({ topics, message: text.trim() }, { onSuccess: onClose });
  };

  const duplicate = create.error instanceof ApiError && create.error.status === 409;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="presentation">
      <div className="sv-overlay absolute inset-0" onClick={onClose} />
      <form
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="feedback-from-message-title"
        className="relative flex max-h-[92dvh] w-full flex-col rounded-t-box border border-base-300 bg-base-200 shadow-[0_25px_50px_-12px_var(--sv-shadow)] sm:max-w-xl sm:rounded-box"
      >
        <header className="flex items-start justify-between gap-4 px-5 pt-6 sm:px-8 sm:pt-8">
          <div className="space-y-1">
            <h2 id="feedback-from-message-title" className="text-2xl font-bold">
              {t('message.createFeedback')}
            </h2>
            <p className="sv-muted text-[15px]">{t('message.feedbackLead')}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('editor.close')}
            className="btn btn-circle shrink-0 border-0 bg-base-300 hover:bg-base-300/70"
          >
            <CloseIcon className="size-5" />
          </button>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-6 sm:px-8">
          <label className="block space-y-1.5">
            <span className="text-[15px] font-medium">{t('message.feedbackText')}</span>
            <textarea
              required
              maxLength={5000}
              value={text}
              onChange={(event) => setText(event.target.value)}
              className="textarea max-h-80 min-h-32 w-full text-base leading-relaxed field-sizing-content"
            />
          </label>
          <fieldset>
            <legend className="pb-2 text-[15px] font-medium">{t('feedback.topics')}</legend>
            <div className="flex flex-wrap gap-2">
              {FeedbackTopicSchema.options.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  aria-pressed={topics.includes(topic)}
                  onClick={() => toggle(topic)}
                  className={chipClass}
                >
                  {t(`feedback.topic.${topic}`)}
                </button>
              ))}
            </div>
          </fieldset>
          {create.isError && (
            <p role="alert" className={alertClass}>
              {t(duplicate ? 'message.feedbackDuplicate' : 'message.feedbackError')}
            </p>
          )}
        </div>

        <footer className="flex justify-end gap-2 border-t border-base-300 px-5 py-4 sm:px-8">
          <button type="button" onClick={onClose} className="btn border-base-300 bg-transparent font-normal">
            {t('reply.cancel')}
          </button>
          <button
            type="submit"
            disabled={create.isPending || topics.length === 0 || !text.trim()}
            className="btn btn-primary"
          >
            {t(create.isPending ? 'message.feedbackSaving' : 'message.createFeedback')}
          </button>
        </footer>
      </form>
    </div>
  );
}
