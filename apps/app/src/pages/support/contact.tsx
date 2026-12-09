import { useCreateCase, useProfile } from '@storvify/api-client';
import { ContactTopicSchema, CreateContactRequestSchema, SUPPORT_EMAIL, type ContactTopic, SUPPORT_MESSAGE_MAX, PERSON_NAME_MAX, EMAIL_MAX } from '@storvify/shared';
import type { Session } from '@supabase/supabase-js';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useOutletContext } from 'react-router';
import { ChevronRightIcon, HelpIcon, MailIcon, SendIcon } from '../../components/icons';
import { sendErrorKey, SentMessage, SupportPage } from '../../components/support/support-page';
import { choiceClass, fieldClass, labelClass } from '../../components/ui/field';
import { useI18n } from '../../i18n/i18n';
import { casePath } from '../../lib/paths';

const faq = ['record', 'microphone', 'gift'] as const;
type Field = 'name' | 'email' | 'message';

// Skriv til os (kundedashboard-canvasset). Bliver en sag, kunden kan følge
// under Hjælp. Vi svarer på den email, der står i formularen.
export function Contact() {
  const { t } = useI18n();
  const session = useOutletContext<Session>();
  const { data: profile } = useProfile(session.user.id);
  const send = useCreateCase();
  // Navn og email er udfyldt fra profilen, indtil brugeren retter dem.
  const [name, setName] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [topic, setTopic] = useState<ContactTopic>('book');
  const [message, setMessage] = useState('');
  const [showErrors, setShowErrors] = useState(false);

  const input = {
    name: name ?? profile?.name ?? '',
    email: email ?? session.user.email ?? '',
    topic,
    message,
  };

  if (send.isSuccess) {
    return (
      <SupportPage title={t('contact.title')} lead={t('contact.lead')}>
        <SentMessage
          title={t('contact.sentTitle')}
          text={t('contact.sentText', { email: input.email.trim(), number: send.data.number })}
          action={{ to: casePath(send.data.number), label: t('contact.viewCase') }}
        />
      </SupportPage>
    );
  }

  const parsed = CreateContactRequestSchema.safeParse(input);
  const invalid = new Set(parsed.success ? [] : parsed.error.issues.map((issue) => issue.path[0] as Field));
  const errorFor = (field: Field) => {
    if (!showErrors || !invalid.has(field)) return null;
    return field === 'email' && input.email.trim() ? t('contact.emailInvalid') : t('contact.required');
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!parsed.success) {
      setShowErrors(true);
      const first = (['name', 'email', 'message'] as const).find((field) => invalid.has(field));
      if (first) document.getElementById(`contact-${first}`)?.focus();
      return;
    }
    send.mutate(parsed.data);
  };

  const field = (id: Field, label: string, control: (props: FieldProps) => ReactNode, hint?: string) => {
    const error = errorFor(id);
    const describedBy = [hint && `contact-${id}-hint`, error && `contact-${id}-error`].filter(Boolean).join(' ');
    return (
      <div className="flex min-w-0 flex-col gap-2">
        <label htmlFor={`contact-${id}`} className={labelClass}>
          {label}
        </label>
        {control({ id: `contact-${id}`, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy || undefined })}
        {hint && (
          <span id={`contact-${id}-hint`} className="sv-muted text-15">
            {hint}
          </span>
        )}
        {error && (
          <span id={`contact-${id}-error`} className="text-15 font-medium text-error">
            {error}
          </span>
        )}
      </div>
    );
  };

  return (
    <SupportPage title={t('contact.title')} lead={t('contact.lead')}>
      {/* På mobil: svarene først, så formularen, så mailen (som i designet). Fra lg
          står formularen til venstre og de to kasser over hinanden til højre. */}
      <div className="flex flex-col gap-8 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-16 lg:gap-y-5 xl:grid-cols-[minmax(0,1fr)_400px] xl:gap-x-[72px]">
        <section
          aria-labelledby="contact-faq-title"
          className="flex flex-col gap-3 rounded-box bg-base-200 px-6 py-6 md:px-8 md:py-7 lg:col-start-2 lg:row-start-1"
        >
          <div className="flex items-center gap-2.5">
            <HelpIcon className="size-[22px]" />
            <h2 id="contact-faq-title" className="text-xl font-medium leading-snug">
              {t('contact.faqTitle')}
            </h2>
          </div>
          <div className="flex flex-col">
            {faq.map((key) => (
              <Link
                key={key}
                to={`/help#faq-${key}`}
                className="flex min-h-13 items-center justify-between gap-3 border-t border-base-300 py-2.5 text-base font-medium leading-snug"
              >
                {t(`help.faq.${key}.q`)}
                <ChevronRightIcon className="size-[18px] shrink-0" />
              </Link>
            ))}
          </div>
          <Link to="/help#faq" className="text-base font-bold underline underline-offset-[3px]">
            {t('contact.faqAll')}
          </Link>
        </section>

        <form
          onSubmit={submit}
          noValidate
          aria-label={t('contact.title')}
          className="flex min-w-0 flex-col gap-7 lg:col-start-1 lg:row-span-2 lg:row-start-1"
        >
          <div className="grid gap-5 md:grid-cols-2">
            {field('name', t('contact.name'), (props) => (
              <input
                {...props}
                type="text"
                autoComplete="name"
                value={input.name}
                onChange={(event) => setName(event.target.value)}
                maxLength={PERSON_NAME_MAX}
                className={`${fieldClass} h-[52px]`}
              />
            ))}
            {field(
              'email',
              t('contact.email'),
              (props) => (
                <input
                  {...props}
                  type="email"
                  autoComplete="email"
                  value={input.email}
                  onChange={(event) => setEmail(event.target.value)}
                  maxLength={EMAIL_MAX}
                  className={`${fieldClass} h-[52px]`}
                />
              ),
              t('contact.emailHint'),
            )}
          </div>

          <fieldset className="flex flex-col">
            <legend className={`${labelClass} mb-2.5`}>{t('contact.topicLabel')}</legend>
            <div className="flex flex-wrap gap-2">
              {ContactTopicSchema.options.map((value) => (
                <label key={value} className={choiceClass}>
                  <input
                    type="radio"
                    name="topic"
                    checked={topic === value}
                    onChange={() => setTopic(value)}
                    className="absolute size-px opacity-0"
                  />
                  {t(`contact.topic.${value}`)}
                </label>
              ))}
            </div>
          </fieldset>

          {field('message', t('contact.message'), (props) => (
            <textarea
              {...props}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder={t('contact.messagePlaceholder')}
              maxLength={SUPPORT_MESSAGE_MAX}
              rows={7}
              className={`${fieldClass} min-h-[200px] resize-none py-3.5 leading-relaxed`}
            />
          ))}

          {send.isError && (
            <p role="alert" className="text-15 font-medium text-error">
              {t(sendErrorKey(send.error))}
            </p>
          )}
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-4">
            <button type="submit" disabled={send.isPending} className="btn btn-primary h-auto min-h-14 px-7 text-17 font-bold">
              <SendIcon className="size-5" />
              {send.isPending ? t('support.sending') : t('contact.submit')}
            </button>
            <span className="sv-muted text-15">{t('contact.responseTime')}</span>
          </div>
        </form>

        <section
          aria-labelledby="contact-email-title"
          className="flex flex-col gap-1.5 rounded-box border border-base-300 px-6 py-6 md:px-8 md:py-7 lg:col-start-2 lg:row-start-2"
        >
          <h2 id="contact-email-title" className="text-xl font-medium leading-snug">
            {t('contact.emailTitle')}
          </h2>
          <a href={`mailto:${SUPPORT_EMAIL}`} className="flex items-center gap-2 text-17 font-bold underline underline-offset-[3px]">
            <MailIcon className="size-5" />
            {SUPPORT_EMAIL}
          </a>
        </section>
      </div>
    </SupportPage>
  );
}

type FieldProps = { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string };
