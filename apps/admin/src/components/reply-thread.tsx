import { useOpenAdminAttachment, useSendSupportMessage, type MessageTarget } from '@storvify/api-client';
import { SUPPORT_EMAIL, type SupportMessage, type SupportMessageStatus } from '@storvify/shared';
import { useState, type FormEvent } from 'react';
import { useI18n } from '../i18n/i18n';
import { PaperclipIcon, ReplyIcon, SendIcon } from './icons';
import { alertClass, badgeClass, formatDateTime } from './support-parts';

// Status med flade og tekst; "Ikke sendt" får koral, fordi den kræver handling.
const statusBadge: Record<Exclude<SupportMessageStatus, 'received'>, string> = {
  sending: 'bg-base-200',
  sent: 'bg-primary text-primary-content',
  failed: 'bg-secondary font-medium text-secondary-content',
};

/**
 * Beskederne i en tråd og en editor til et svar. Svaret sendes via Brevo fra
 * support@storvify.com med trådens reply-adresse, så kundens svar kommer ind
 * i samme tråd (#58).
 */
export function ReplyThread({
  messages,
  target,
  to,
  defaultSubject,
}: {
  messages: SupportMessage[];
  target: MessageTarget;
  to: string;
  defaultSubject: string;
}) {
  const { t } = useI18n();
  const [writing, setWriting] = useState(false);

  return (
    <div className="space-y-4">
      {messages.length > 0 && (
        <ol aria-label={t('reply.thread')} className="flex flex-col gap-4">
          {messages.map((message) => (
            <MessageItem key={message.id} message={message} />
          ))}
        </ol>
      )}
      {writing ? (
        <Editor target={target} to={to} defaultSubject={defaultSubject} onDone={() => setWriting(false)} />
      ) : (
        <button
          type="button"
          onClick={() => setWriting(true)}
          className="btn btn-outline w-full sm:w-auto"
        >
          <ReplyIcon className="size-4" />
          {t('reply.write')}
        </button>
      )}
    </div>
  );
}

// Kundens beskeder står til venstre på baggrunden, vores til højre på base-300.
function MessageItem({ message }: { message: SupportMessage }) {
  const { t, locale } = useI18n();
  const [full, setFull] = useState(false);
  const ours = message.direction === 'out';
  const who = ours ? (message.sentBy ?? t('reply.unknownSender')) : (message.fromName ?? message.fromEmail);

  return (
    <li
      className={`max-w-[88%] space-y-2 p-4 sm:p-5 ${
        ours
          ? 'self-end rounded-[20px_20px_6px_20px] bg-base-300'
          : 'self-start rounded-[20px_20px_20px_6px] border border-base-300 bg-base-100'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
        {message.status !== 'received' && (
          <span className={`${badgeClass} ${statusBadge[message.status]}`}>
            {t(`reply.status.${message.status}`)}
          </span>
        )}
        <span className="sv-muted">{t('reply.sentBy', { name: who, date: formatDateTime(message.createdAt, locale) })}</span>
      </div>
      {message.subject && <p className="font-bold">{message.subject}</p>}
      <p className="whitespace-pre-wrap break-words leading-relaxed">
        {full && message.fullText ? message.fullText : message.text}
      </p>
      {message.fullText && (
        <button
          type="button"
          onClick={() => setFull(!full)}
          aria-expanded={full}
          className="text-sm font-medium underline underline-offset-4 hover:opacity-80"
        >
          {t(full ? 'reply.hideQuoted' : 'reply.showQuoted')}
        </button>
      )}
      {message.attachments.length > 0 && <Attachments attachments={message.attachments} />}
    </li>
  );
}

// Filer, kunden har vedhæftet i appen. Åbnes med en kort URL i en ny fane.
function Attachments({ attachments }: { attachments: SupportMessage['attachments'] }) {
  const { t } = useI18n();
  const open = useOpenAdminAttachment();
  return (
    <div className="space-y-1">
      <ul className="flex flex-wrap gap-2">
        {attachments.map((attachment) => (
          <li key={attachment.id}>
            <button
              type="button"
              onClick={() => open.mutate(attachment.id)}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-base-300 px-3 py-1.5 text-sm hover:bg-base-300/60"
            >
              <PaperclipIcon className="size-4" />
              <span className="break-all">{attachment.name}</span>
            </button>
          </li>
        ))}
      </ul>
      {open.isError && <p className={alertClass}>{t('reply.attachmentError')}</p>}
    </div>
  );
}

// Teksten bliver stående, hvis mailen ikke kom afsted, så den kan sendes igen.
function Editor({
  target,
  to,
  defaultSubject,
  onDone,
}: {
  target: MessageTarget;
  to: string;
  defaultSubject: string;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const send = useSendSupportMessage(target);
  const [subject, setSubject] = useState(defaultSubject);
  const [body, setBody] = useState('');
  const sent = send.data?.messages.at(-1);
  const failed = send.isError || sent?.status === 'failed';

  const submit = (event: FormEvent) => {
    event.preventDefault();
    send.mutate(
      { subject, body },
      {
        onSuccess: (thread) => {
          if (thread.messages.at(-1)?.status === 'sent') onDone();
        },
      },
    );
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-[20px] border border-base-300 bg-base-100 p-4 sm:p-5">
      <p className="sv-muted break-all text-sm">
        {t('reply.to', { email: to })} · {t('reply.from', { email: SUPPORT_EMAIL })}
      </p>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">{t('reply.subject')}</span>
        <input required maxLength={200} value={subject} onChange={(event) => setSubject(event.target.value)} className="input w-full" />
      </label>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">{t('reply.body')}</span>
        <textarea
          required
          rows={8}
          maxLength={20000}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          className="textarea w-full resize-y text-base leading-relaxed"
        />
      </label>
      {failed && (
        <p role="alert" className={alertClass}>
          {t(send.isError ? 'reply.error' : 'reply.failed')}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="submit"
          disabled={send.isPending}
          className="btn btn-primary order-2 flex-1 sm:flex-none"
        >
          <SendIcon className="size-4" />
          {t(send.isPending ? 'reply.sending' : 'reply.send')}
        </button>
        <button
          type="button"
          onClick={onDone}
          disabled={send.isPending}
          className="btn order-1 flex-1 border-base-300 bg-transparent font-normal sm:flex-none"
        >
          {t('reply.cancel')}
        </button>
      </div>
    </form>
  );
}
