import { ApiError, useCase, useOpenAttachment, useReplyCase, useUploadCaseAttachment } from '@storvify/api-client';
import {
  ReplyCaseSchema,
  SUPPORT_ATTACHMENT_MAX_BYTES,
  SUPPORT_ATTACHMENTS_PER_MESSAGE,
  SupportAttachmentMimeSchema,
  type CustomerCase,
  type CustomerCaseMessage,
  type SupportAttachment,
} from '@storvify/shared';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { InfoIcon, PaperclipIcon, SendIcon, XIcon } from '../../components/icons';
import { fieldClass, labelClass, sendErrorKey, SupportPage } from '../../components/support/support-page';
import { useI18n } from '../../i18n/i18n';

// Én sag under Hjælp: tråden med os, og et felt til at skrive videre med
// vedhæftede filer. Linket står i vores mails (caseUrl i @storvify/shared).

/** En fil i svarfeltet: uploades straks, sendes med svaret. */
interface Upload {
  key: string;
  name: string;
  attachment?: SupportAttachment;
  failed?: boolean;
}

export function Case() {
  const { t } = useI18n();
  const number = Number(useParams().number);
  const query = useCase(number);

  if (query.isPending) return <span className="loading loading-spinner loading-lg mx-auto my-16 text-primary" />;
  if (query.isError) {
    const missing = query.error instanceof ApiError && (query.error.status === 404 || query.error.status === 400);
    return (
      <SupportPage title={missing ? t('cases.notFoundTitle') : t('nav.help')} lead={missing ? t('cases.notFoundText') : t('cases.loadError')}>
        <Link to="/help" className="btn btn-primary h-auto min-h-12 self-start px-6 text-base font-bold">
          {t('support.backToHelp')}
        </Link>
      </SupportPage>
    );
  }

  const detail = query.data;
  return (
    <SupportPage title={detail.subject} lead={<CaseMeta item={detail} />}>
      <ol className="flex flex-col gap-4">
        {detail.messages.map((message) => (
          <Message key={message.id} message={message} />
        ))}
      </ol>
      {detail.status === 'closed' && (
        <p role="status" className="flex items-start gap-2.5 rounded-box bg-base-200 px-5 py-4 text-17">
          <InfoIcon className="mt-0.5 size-5 shrink-0 text-primary" />
          {t('cases.closedInfo')}
        </p>
      )}
      <ReplyForm number={number} />
    </SupportPage>
  );
}

/** Status, emne og dato under titlen. Nummeret kun, når det ikke står i emnet. */
export function CaseMeta({ item, date = 'created' }: { item: CustomerCase; date?: 'created' | 'last' }) {
  const { t, locale } = useI18n();
  const day = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(
    new Date(date === 'created' ? item.createdAt : item.lastMessageAt),
  );
  const parts = [
    item.subject.includes(`#${item.number}`) ? null : `#${item.number}`,
    item.topic ? t(`contact.topic.${item.topic}`) : t('cases.mail'),
    t(date === 'created' ? 'cases.created' : 'cases.lastMessage', { date: day }),
  ].filter(Boolean);
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <StatusBadge status={item.status} />
      <span>{parts.join(' · ')}</span>
    </span>
  );
}

const badgeClass: Record<CustomerCase['status'], string> = {
  waiting: 'badge-neutral',
  answered: 'badge-primary',
  closed: 'badge-ghost',
};

export function StatusBadge({ status }: { status: CustomerCase['status'] }) {
  const { t } = useI18n();
  return <span className={`badge ${badgeClass[status]} font-bold`}>{t(`cases.status.${status}`)}</span>;
}

function Message({ message }: { message: CustomerCaseMessage }) {
  const { t, locale } = useI18n();
  const open = useOpenAttachment();
  const ours = message.direction === 'out';
  const time = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(message.createdAt));
  return (
    <li
      className={`flex flex-col gap-2 rounded-box px-5 py-4 md:max-w-[85%] ${
        ours ? 'border border-base-300 md:self-end' : 'bg-base-200 md:self-start'
      }`}
    >
      <p className="sv-muted text-15 font-bold">
        {ours ? t('cases.us') : t('cases.you')} · {time}
      </p>
      <p className="whitespace-pre-line break-words text-17 leading-relaxed">{message.text}</p>
      {message.attachments.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {message.attachments.map((attachment) => (
            <li key={attachment.id}>
              <button
                type="button"
                onClick={() => open.mutate(attachment.id)}
                className="flex min-h-11 items-center gap-2 text-left text-17 font-bold underline underline-offset-[3px]"
              >
                <PaperclipIcon className="size-5 shrink-0" />
                <span className="break-all">{attachment.name}</span>
                <span className="sv-muted shrink-0 font-normal no-underline">{formatSize(attachment.size, locale)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {open.isError && (
        <p role="alert" className="text-15 font-medium text-error">
          {t('cases.openFileError')}
        </p>
      )}
    </li>
  );
}

function ReplyForm({ number }: { number: number }) {
  const { t } = useI18n();
  const reply = useReplyCase(number);
  const upload = useUploadCaseAttachment(number);
  const [body, setBody] = useState('');
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);

  const uploading = uploads.some((u) => !u.attachment && !u.failed);
  const attachmentIds = uploads.flatMap((u) => (u.attachment ? [u.attachment.id] : []));
  const parsed = ReplyCaseSchema.safeParse({ body, attachmentIds });

  // Filerne valideres her med de samme grænser som api'en og uploades straks.
  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])];
    event.target.value = '';
    setFileError(null);
    const room = SUPPORT_ATTACHMENTS_PER_MESSAGE - uploads.filter((u) => !u.failed).length;
    for (const file of files.slice(0, Math.max(room, 0))) {
      if (!SupportAttachmentMimeSchema.safeParse(file.type).success) {
        setFileError(t('cases.fileType', { name: file.name }));
        continue;
      }
      if (file.size > SUPPORT_ATTACHMENT_MAX_BYTES) {
        setFileError(t('cases.fileSize', { name: file.name }));
        continue;
      }
      const key = crypto.randomUUID();
      setUploads((current) => [...current, { key, name: file.name }]);
      upload.mutateAsync(file).then(
        (attachment) => setUploads((current) => current.map((u) => (u.key === key ? { ...u, attachment } : u))),
        () => setUploads((current) => current.map((u) => (u.key === key ? { ...u, failed: true } : u))),
      );
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!parsed.success || uploading) return;
    reply.mutate(parsed.data, {
      onSuccess: () => {
        setBody('');
        setUploads([]);
      },
    });
  };

  const full = uploads.filter((u) => !u.failed).length >= SUPPORT_ATTACHMENTS_PER_MESSAGE;

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 border-t border-base-300 pt-6" noValidate>
      <label htmlFor="case-reply" className={labelClass}>
        {t('cases.replyLabel')}
      </label>
      <textarea
        id="case-reply"
        value={body}
        onChange={(event) => setBody(event.target.value)}
        placeholder={t('cases.replyPlaceholder')}
        maxLength={5000}
        rows={5}
        className={`${fieldClass} min-h-[160px] resize-y py-3.5 leading-relaxed`}
      />

      <div className="flex flex-col gap-2">
        <label className={`btn btn-outline h-auto min-h-12 self-start px-5 text-base font-bold ${full ? 'btn-disabled' : ''}`}>
          <PaperclipIcon className="size-5" />
          {t('cases.attach')}
          <input
            type="file"
            multiple
            accept={SupportAttachmentMimeSchema.options.join(',')}
            onChange={choose}
            disabled={full}
            className="sr-only"
          />
        </label>
        <span className="sv-muted text-15">{t('cases.attachHint', { count: SUPPORT_ATTACHMENTS_PER_MESSAGE })}</span>
        {uploads.length > 0 && (
          <ul className="flex flex-col gap-1.5">
            {uploads.map((u) => (
              <li key={u.key} className="flex min-h-11 items-center gap-2 text-17">
                <PaperclipIcon className="size-5 shrink-0" />
                <span className="break-all">{u.name}</span>
                {!u.attachment && !u.failed && <span className="sv-muted text-15">{t('cases.uploading')}</span>}
                {u.failed && <span className="text-15 font-medium text-error">{t('cases.uploadError', { name: u.name })}</span>}
                <button
                  type="button"
                  onClick={() => setUploads((current) => current.filter((x) => x.key !== u.key))}
                  aria-label={t('cases.removeFile', { name: u.name })}
                  className="btn btn-ghost btn-circle btn-sm ml-auto"
                >
                  <XIcon className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {fileError && (
          <p role="alert" className="text-15 font-medium text-error">
            {fileError}
          </p>
        )}
      </div>

      {reply.isError && (
        <p role="alert" className="text-15 font-medium text-error">
          {t(sendErrorKey(reply.error))}
        </p>
      )}
      {reply.isSuccess && !body && (
        <p role="status" className="sv-muted text-15">
          {t('cases.sent')}
        </p>
      )}
      <button
        type="submit"
        disabled={!parsed.success || uploading || reply.isPending}
        className="btn btn-primary h-auto min-h-14 self-start px-7 text-17 font-bold"
      >
        <SendIcon className="size-5" />
        {reply.isPending ? t('support.sending') : t('cases.send')}
      </button>
    </form>
  );
}

function formatSize(bytes: number, locale: string): string {
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  return bytes < 1024 * 1024 ? `${format.format(Math.max(bytes / 1024, 0.1))} kB` : `${format.format(bytes / 1024 / 1024)} MB`;
}
