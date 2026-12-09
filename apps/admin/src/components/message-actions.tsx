import { hasStatus, useFeedbackFromMessage } from '@storvify/api-client';
import { FEEDBACK_MESSAGE_MAX, FeedbackTopicSchema, type FeedbackTopic, type SupportMessage } from '@storvify/shared';
import { useEffect, useState, type FormEvent } from 'react';
import { useI18n } from '../i18n/i18n';
import { useScrollLock } from '../lib/use-scroll-lock';
import { CloseIcon, CopyIcon, FeedbackIcon } from './icons';
import { alertClass, chipClass } from './support-parts';

// Lille rund ikonknap med et tip ved hover. Navnet står også som aria-label.
const iconButton = 'btn btn-circle btn-ghost btn-sm';

/**
 * Handlingerne ud for en besked i en sag: to ikoner med et tip, når musen
 * står over dem. "Opret feedback" kun på kundens beskeder, der ikke allerede
 * er blevet til feedback. Vises ved hover på desktop og altid på en skærm
 * uden hover.
 */
export function MessageActions({ message }: { message: SupportMessage }) {
  const { t } = useI18n();
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState(false);
  const canCreate = message.direction === 'in' && !message.feedbackId;
  // Ikonerne står inde mod midten, så tippet vender væk fra boblen.
  const side = message.direction === 'in' ? 'tooltip-right' : 'tooltip-left';

  const copy = async () => {
    await navigator.clipboard.writeText(message.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <>
      <div
        className={`flex shrink-0 flex-col gap-0.5 transition-opacity [@media(hover:none)]:opacity-100 ${
          copied ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'
        }`}
      >
        {canCreate && (
          <span className={`tooltip ${side}`} data-tip={t('message.createFeedback')}>
            <button
              type="button"
              aria-label={t('message.createFeedback')}
              onClick={() => setCreating(true)}
              className={iconButton}
            >
              <FeedbackIcon className="size-[18px]" />
            </button>
          </span>
        )}
        <span
          className={`tooltip ${side} ${copied ? 'tooltip-open' : ''}`}
          data-tip={t(copied ? 'message.copied' : 'message.copy')}
        >
          <button type="button" aria-label={t('message.copy')} onClick={() => void copy()} className={iconButton}>
            <CopyIcon className="size-[18px]" />
          </button>
        </span>
        <span role="status" className="sr-only">
          {copied ? t('message.copied') : ''}
        </span>
      </div>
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
  useScrollLock();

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

  const duplicate = hasStatus(create.error, 409);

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
              maxLength={FEEDBACK_MESSAGE_MAX}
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
          <button type="button" onClick={onClose} className="btn btn-ghost font-normal">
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
