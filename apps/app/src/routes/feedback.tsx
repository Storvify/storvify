import { useSendFeedback } from '@storvify/api-client';
import { FeedbackTopicSchema, type FeedbackTopic } from '@storvify/shared';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { CheckIcon, InfoIcon, MoodIcon, SendIcon } from '../components/icons';
import { choiceClass, fieldClass, labelClass, sendErrorKey, SentMessage, SupportPage } from '../components/support-page';
import { useI18n } from '../i18n/i18n';

const ratings = [1, 2, 3, 4, 5] as const;

// Giv feedback (kundedashboard-canvasset). Gemmes i tabellen feedback, som
// admin viser for sig (#54). Vi svarer ikke på feedback; hjælp går via kontakt.
export function Feedback() {
  const { t } = useI18n();
  const send = useSendFeedback();
  const [rating, setRating] = useState<number | null>(null);
  const [topics, setTopics] = useState<FeedbackTopic[]>([]);
  const [message, setMessage] = useState('');
  const [mayContact, setMayContact] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  if (send.isSuccess) {
    return (
      <SupportPage narrow title={t('feedback.title')} lead={t('feedback.lead')}>
        <SentMessage title={t('feedback.sentTitle')} text={t('feedback.sentText')} />
      </SupportPage>
    );
  }

  const toggleTopic = (topic: FeedbackTopic) =>
    setTopics((current) => (current.includes(topic) ? current.filter((x) => x !== topic) : [...current, topic]));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (rating === null) {
      setShowErrors(true);
      document.getElementById('feedback-rating-1')?.focus();
      return;
    }
    send.mutate({ rating, topics, message: message.trim() || null, mayContact });
  };

  const ratingMissing = showErrors && rating === null;

  return (
    <SupportPage narrow title={t('feedback.title')} lead={t('feedback.lead')}>
      <form onSubmit={submit} noValidate aria-label={t('feedback.title')} className="flex flex-col gap-8">
        <fieldset aria-describedby={ratingMissing ? 'feedback-rating-error' : undefined} className="flex flex-col">
          <legend className="mb-3.5 text-lg font-bold leading-snug">{t('feedback.ratingLabel')}</legend>
          <div className="grid grid-cols-5 gap-1.5 md:gap-3">
            {ratings.map((value) => (
              <label
                key={value}
                className={`relative flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 rounded-[16px] border px-0.5 py-2.5 text-center text-13 font-medium leading-tight has-checked:border-primary has-checked:bg-primary has-checked:font-bold has-checked:text-primary-content has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary md:min-h-[120px] md:rounded-[20px] md:px-2 md:py-4 md:text-base ${ratingMissing ? 'border-error' : 'border-base-content/50'}`}
              >
                <input
                  id={`feedback-rating-${value}`}
                  type="radio"
                  name="rating"
                  checked={rating === value}
                  onChange={() => setRating(value)}
                  className="absolute size-px opacity-0"
                />
                <MoodIcon rating={value} className="size-8 md:size-9" />
                {t(`feedback.rating.${value}`)}
              </label>
            ))}
          </div>
          {ratingMissing && (
            <p id="feedback-rating-error" className="mt-2 text-15 font-medium text-error">
              {t('feedback.ratingMissing')}
            </p>
          )}
        </fieldset>

        <fieldset className="flex flex-col gap-2.5">
          <legend className={`${labelClass} mb-2.5`}>
            {t('feedback.topicsLabel')} <span className="sv-muted font-normal">{t('support.optional')}</span>
          </legend>
          <span className="sv-muted text-15">{t('feedback.topicsHint')}</span>
          <div className="flex flex-wrap gap-2">
            {FeedbackTopicSchema.options.map((topic) => (
              <label key={topic} className={choiceClass}>
                <input
                  type="checkbox"
                  checked={topics.includes(topic)}
                  onChange={() => toggleTopic(topic)}
                  className="absolute size-px opacity-0"
                />
                <CheckIcon className="hidden size-4 group-has-checked:block" />
                {t(`feedback.topic.${topic}`)}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="flex flex-col gap-2">
          <label htmlFor="feedback-message" className={labelClass}>
            {t('feedback.messageLabel')} <span className="sv-muted font-normal">{t('support.optional')}</span>
          </label>
          <textarea
            id="feedback-message"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder={t('feedback.messagePlaceholder')}
            maxLength={5000}
            rows={5}
            className={`${fieldClass} min-h-40 resize-y py-3.5 leading-relaxed`}
          />
        </div>

        <label className="flex cursor-pointer items-start gap-3 text-base leading-normal">
          <input
            type="checkbox"
            checked={mayContact}
            onChange={(event) => setMayContact(event.target.checked)}
            className="checkbox checkbox-primary mt-0.5 size-6 shrink-0"
          />
          {t('feedback.mayContact')}
        </label>

        {send.isError && (
          <p role="alert" className="text-15 font-medium text-error">
            {t(sendErrorKey(send.error))}
          </p>
        )}
        <button
          type="submit"
          disabled={send.isPending}
          className="btn btn-primary h-auto min-h-14 w-full px-7 text-17 font-bold md:w-auto md:self-start"
        >
          <SendIcon className="size-5" />
          {send.isPending ? t('support.sending') : t('feedback.submit')}
        </button>

        <div className="flex gap-3 rounded-[18px] bg-base-200 px-[18px] py-4 text-base leading-normal">
          <InfoIcon className="mt-0.5 size-5 shrink-0" />
          <p>
            {t('feedback.note')}{' '}
            <Link to="/contact" className="font-bold underline underline-offset-[3px]">
              {t('feedback.noteLink')}
            </Link>
            .
          </p>
        </div>
      </form>
    </SupportPage>
  );
}
