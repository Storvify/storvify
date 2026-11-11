import { useOpenAdminAttachment, useSendSupportMessage, type MessageTarget } from '@storvify/api-client';
import { SUPPORT_EMAIL, type SupportMessage, type SupportMessageStatus } from '@storvify/shared';
import { useState, type FormEvent } from 'react';
import { useI18n } from '../i18n/i18n';
import { PaperclipIcon, ReplyIcon } from './icons';
import { formatDateTime } from './support-parts';

const statusBadge: Record<Exclude<SupportMessageStatus, 'received'>, string> = {
  sending: 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300',
  sent: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  failed: 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300',
};

const field =
  'w-full rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-stone-200 focus:outline-none focus:ring-2 focus:ring-stone-900 dark:bg-stone-900 dark:ring-stone-700 dark:focus:ring-stone-100';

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
        <ol aria-label={t('reply.thread')} className="space-y-3">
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
          className="inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-full bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800 sm:w-auto dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-white"
        >
          <ReplyIcon className="size-4" />
          {t('reply.write')}
        </button>
      )}
    </div>
  );
}

// Kundens beskeder står til venstre på hvidt, vores til højre på gråt.
function MessageItem({ message }: { message: SupportMessage }) {
  const { t, locale } = useI18n();
  const [full, setFull] = useState(false);
  const ours = message.direction === 'out';
  const who = ours ? (message.sentBy ?? t('reply.unknownSender')) : (message.fromName ?? message.fromEmail);

  return (
    <li
      className={`space-y-2 rounded-xl p-4 ${
        ours ? 'ml-6 bg-stone-100 dark:bg-stone-800/70' : 'mr-6 ring-1 ring-stone-200 dark:ring-stone-700'
      }`}
    >
      <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
        {message.status !== 'received' && (
          <span className={`rounded-full px-2 py-0.5 ${statusBadge[message.status]}`}>
            {t(`reply.status.${message.status}`)}
          </span>
        )}
        <span>{t('reply.sentBy', { name: who, date: formatDateTime(message.createdAt, locale) })}</span>
      </div>
      {message.subject && <p className="text-sm font-medium">{message.subject}</p>}
      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-stone-700 dark:text-stone-200">
        {full && message.fullText ? message.fullText : message.text}
      </p>
      {message.fullText && (
        <button
          type="button"
          onClick={() => setFull(!full)}
          aria-expanded={full}
          className="text-xs font-medium text-stone-500 underline-offset-2 hover:underline dark:text-stone-400"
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
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ring-1 ring-stone-200 hover:bg-stone-100 dark:ring-stone-700 dark:hover:bg-stone-800"
            >
              <PaperclipIcon className="size-3.5" />
              <span className="break-all">{attachment.name}</span>
            </button>
          </li>
        ))}
      </ul>
      {open.isError && <p className="text-xs text-red-600 dark:text-red-400">{t('reply.attachmentError')}</p>}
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
    <form onSubmit={submit} className="space-y-3 rounded-xl p-4 ring-1 ring-stone-200 dark:ring-stone-700">
      <p className="break-all text-xs text-stone-500 dark:text-stone-400">
        {t('reply.to', { email: to })} · {t('reply.from', { email: SUPPORT_EMAIL })}
      </p>
      <label className="block space-y-1">
        <span className="text-xs font-medium">{t('reply.subject')}</span>
        <input required maxLength={200} value={subject} onChange={(event) => setSubject(event.target.value)} className={field} />
      </label>
      <label className="block space-y-1">
        <span className="text-xs font-medium">{t('reply.body')}</span>
        <textarea
          required
          rows={8}
          maxLength={20000}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          className={`${field} resize-y leading-relaxed`}
        />
      </label>
      {failed && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {t(send.isError ? 'reply.error' : 'reply.failed')}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={send.isPending}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800 disabled:opacity-50 sm:flex-none dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-white"
        >
          {t(send.isPending ? 'reply.sending' : 'reply.send')}
        </button>
        <button
          type="button"
          onClick={onDone}
          disabled={send.isPending}
          className="inline-flex flex-1 items-center justify-center rounded-full px-4 py-2 text-sm font-medium ring-1 ring-stone-200 hover:bg-stone-100 disabled:opacity-50 sm:flex-none dark:ring-stone-700 dark:hover:bg-stone-800"
        >
          {t('reply.cancel')}
        </button>
      </div>
    </form>
  );
}
