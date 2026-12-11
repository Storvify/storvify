import { useSendFeedback } from '@storvify/api-client';
import { CreateFeedbackSchema, FeedbackTopicSchema, type FeedbackTopic, FEEDBACK_MESSAGE_MAX } from '@storvify/shared';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { CheckIcon, InfoIcon, SendIcon } from '../../components/icons';
import { sendErrorKey, SentMessage, SupportPage } from '../../components/support/support-page';
import { choiceClass, fieldClass, labelClass } from '../../components/ui/field';
import { useI18n } from '../../i18n/i18n';

// Giv feedback (kundedashboard-canvasset). Gemmes i tabellen feedback, som
// admin viser for sig. Mindst ét emne og en tekst er påkrævet. Vi svarer ikke
// på feedback; hjælp går via kontakt.
export function Feedback() {
  const { t } = useI18n();
  const send = useSendFeedback();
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

  // Samme skema som api'en, så reglerne kun står ét sted.
  const parsed = CreateFeedbackSchema.safeParse({ topics, message, mayContact });
  const invalid = new Set(parsed.success ? [] : parsed.error.issues.map((issue) => issue.path[0]));
  const topicsMissing = showErrors && invalid.has('topics');
  const messageMissing = showErrors && invalid.has('message');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!parsed.success) {
      setShowErrors(true);
      document.getElementById(invalid.has('topics') ? 'feedback-topic-0' : 'feedback-message')?.focus();
      return;
    }
    send.mutate(parsed.data);
  };

  return (
    <SupportPage narrow title={t('feedback.title')} lead={t('feedback.lead')}>
      <form onSubmit={submit} noValidate aria-label={t('feedback.title')} className="flex flex-col gap-8">
        <fieldset aria-describedby={topicsMissing ? 'feedback-topics-error' : 'feedback-topics-hint'} className="flex flex-col gap-2.5">
          <legend className={`${labelClass} mb-2.5`}>{t('feedback.topicsLabel')}</legend>
          <span id="feedback-topics-hint" className="sv-muted text-15">
            {t('feedback.topicsHint')}
          </span>
          <div className="flex flex-wrap gap-2">
            {FeedbackTopicSchema.options.map((topic, index) => (
              <label key={topic} className={`${choiceClass} ${topicsMissing ? 'border-error' : ''}`}>
                <input
                  id={`feedback-topic-${index}`}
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
          {topicsMissing && (
            <p id="feedback-topics-error" className="text-15 font-medium text-error">
              {t('feedback.topicsMissing')}
            </p>
          )}
        </fieldset>

        <div className="flex flex-col gap-2">
          <label htmlFor="feedback-message" className={labelClass}>
            {t('feedback.messageLabel')}
          </label>
          <textarea
            id="feedback-message"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder={t('feedback.messagePlaceholder')}
            maxLength={FEEDBACK_MESSAGE_MAX}
            rows={5}
            aria-invalid={messageMissing || undefined}
            aria-describedby={messageMissing ? 'feedback-message-error' : undefined}
            className={`${fieldClass} min-h-40 resize-y py-3.5 leading-relaxed`}
          />
          {messageMissing && (
            <p id="feedback-message-error" className="text-15 font-medium text-error">
              {t('feedback.messageMissing')}
            </p>
          )}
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
