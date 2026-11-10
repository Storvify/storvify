import { useSendSupportReply, useSupportReplies } from '@storvify/api-client';
import { SUPPORT_EMAIL, type SupportReply, type SupportReplyStatus, type SupportReplyTarget } from '@storvify/shared';
import { useState, type FormEvent } from 'react';
import { useI18n } from '../i18n/i18n';
import { ReplyIcon } from './icons';
import { formatDateTime } from './support-parts';

const statusBadge: Record<SupportReplyStatus, string> = {
  sending: 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300',
  sent: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  failed: 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300',
};

const field =
  'w-full rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-stone-200 focus:outline-none focus:ring-2 focus:ring-stone-900 dark:bg-stone-900 dark:ring-stone-700 dark:focus:ring-stone-100';

/**
 * Svar sendt fra admin og en editor til et nyt. Mailen går via Brevo fra
 * support@storvify.com; brugerens svar lander i den indbakke, indtil #58.
 */
export function ReplyThread({
  target,
  id,
  to,
  defaultSubject,
}: {
  target: SupportReplyTarget;
  id: string;
  to: string;
  defaultSubject: string;
}) {
  const { t } = useI18n();
  const replies = useSupportReplies(target, id);
  const [writing, setWriting] = useState(false);

  return (
    <div className="space-y-4">
      {replies.data && replies.data.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold">{t('reply.thread')}</h3>
          <ol className="space-y-3">
            {replies.data.map((reply) => (
              <ReplyItem key={reply.id} reply={reply} />
            ))}
          </ol>
        </section>
      )}
      {writing ? (
        <Editor target={target} id={id} to={to} defaultSubject={defaultSubject} onDone={() => setWriting(false)} />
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

function ReplyItem({ reply }: { reply: SupportReply }) {
  const { t, locale } = useI18n();
  return (
    <li className="space-y-2 rounded-xl bg-stone-50 p-4 dark:bg-stone-800/50">
      <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
        <span className={`rounded-full px-2 py-0.5 ${statusBadge[reply.status]}`}>{t(`reply.status.${reply.status}`)}</span>
        <span>
          {t('reply.sentBy', {
            name: reply.sentBy ?? t('reply.unknownSender'),
            date: formatDateTime(reply.createdAt, locale),
          })}
        </span>
      </div>
      <p className="text-sm font-medium">{reply.subject}</p>
      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-stone-700 dark:text-stone-200">{reply.body}</p>
    </li>
  );
}

// Teksten bliver stående, hvis mailen ikke kom afsted, så den kan sendes igen.
function Editor({
  target,
  id,
  to,
  defaultSubject,
  onDone,
}: {
  target: SupportReplyTarget;
  id: string;
  to: string;
  defaultSubject: string;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const send = useSendSupportReply(target, id);
  const [subject, setSubject] = useState(defaultSubject);
  const [body, setBody] = useState('');
  const failed = send.isError || send.data?.status === 'failed';

  const submit = (event: FormEvent) => {
    event.preventDefault();
    send.mutate(
      { subject, body },
      {
        onSuccess: (reply) => {
          if (reply.status === 'sent') onDone();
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
