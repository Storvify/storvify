import {
  ApiError,
  useCase,
  useOpenAttachment,
  useReplyCase,
  useUploadCaseAttachment,
} from '@storvify/api-client';
import {
  ReplyCaseSchema,
  SUPPORT_ATTACHMENT_MAX_BYTES,
  SUPPORT_ATTACHMENTS_PER_MESSAGE,
  SupportAttachmentMimeSchema,
  type CustomerCase,
  type CustomerCaseMessage,
  type SupportAttachment,
} from '@storvify/shared';
import { motion } from 'motion/react';
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import {
  CheckIcon,
  ChevronLeftIcon,
  PaperclipIcon,
  PencilIcon,
  SendIcon,
  UserIcon,
  XIcon,
} from '../../components/icons';
import { fieldClass, sendErrorKey, SupportPage } from '../../components/support/support-page';
import { SheetHandle, useDragToClose } from '../../components/ui/drag-to-close';
import { useI18n } from '../../i18n/i18n';
import { Spaced } from '../../components/ui/spaced';

// Én sag under Hjælp som en ticket: et banner med status øverst, sagens
// nummer og emne, beskederne i rækkefølge og svarfeltet nederst. Linket står i
// vores mails (caseUrl i @storvify/shared). Mange, der skriver, er ældre:
// banneret siger i ord, hvad der sker nu, og hvem der skriver, ses på
// placering og kant, ikke kun på navnet.

/** En fil i svarfeltet: uploades straks, sendes med svaret. */
interface Upload {
  key: string;
  name: string;
  attachment?: SupportAttachment;
  failed?: boolean;
}

export function Case() {
  const { t, locale } = useI18n();
  const number = Number(useParams().number);
  const query = useCase(number);

  if (query.isPending)
    return <span className="loading loading-spinner loading-lg mx-auto my-16 text-primary" />;
  if (query.isError) {
    const missing =
      query.error instanceof ApiError && (query.error.status === 404 || query.error.status === 400);
    return (
      <SupportPage
        title={missing ? t('cases.notFoundTitle') : t('nav.help')}
        lead={missing ? t('cases.notFoundText') : t('cases.loadError')}
      >
        <Link
          to="/help"
          className="btn btn-primary h-auto min-h-12 self-start px-6 text-base font-bold"
        >
          {t('support.backToHelp')}
        </Link>
      </SupportPage>
    );
  }

  const detail = query.data;
  const messages = detail.messages;
  const last = messages.length - 1;
  const created = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(
    new Date(detail.createdAt),
  );
  const topic = detail.topic ? t(`contact.topic.${detail.topic}`) : t('cases.mail');
  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <div className="mx-auto flex w-full max-w-[840px] flex-col gap-5">
        <Link
          to="/help"
          className="btn border-0 bg-base-200 hover:bg-base-300 h-auto min-h-12 self-start pl-3.5 pr-5 text-17 font-bold"
        >
          <ChevronLeftIcon className="size-5" />
          {t('support.backToHelp')}
        </Link>
        <div
          role="status"
          className="flex flex-col gap-1 rounded-[20px] border-[1.5px] border-primary bg-base-200 px-5 py-5 text-center md:px-7"
        >
          <p className="text-21 font-bold leading-snug md:text-26">
            {t(`cases.banner.${detail.status}.title`)}
          </p>
          <p className="text-base md:text-17">{t(`cases.banner.${detail.status}.text`)}</p>
        </div>
      </div>

      <section
        aria-labelledby="case-title"
        className="-mx-4 rounded-t-[28px] bg-base-200 px-4 pb-16 pt-7 md:mx-0 md:rounded-[32px] md:px-8 md:py-12"
      >
        <div className="mx-auto flex max-w-[840px] flex-col gap-5 md:gap-7">
          <div className="flex flex-col gap-1.5">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-15">
              <StatusBadge status={detail.status} />
              <span className="sv-muted">{t('cases.created', { date: created })}</span>
            </p>
            <h1 id="case-title" className="sv-display mt-1 text-34 leading-tight md:text-5xl">
              {t('cases.title', { number: detail.number })}
            </h1>
            <p className="text-xl font-medium leading-snug md:text-2xl">{detail.subject}</p>
            <p className="sv-muted text-15">{t('cases.topicLine', { topic })}</p>
          </div>
          <ol className="flex flex-col gap-5 md:gap-7">
            {messages.map((message, i) => (
              <Message
                key={message.id}
                message={message}
                // "Ny" på vores svar, som kunden ikke har svaret på endnu.
                isNew={i === last && message.direction === 'out' && detail.status === 'answered'}
                // Kvittering på kundens seneste besked, mens den venter på os.
                received={i === last && message.direction === 'in'}
              />
            ))}
          </ol>
          <ReplyForm
            number={number}
            closed={detail.status === 'closed'}
            replyTo={[...messages].reverse().find((message) => message.direction === 'out')}
          />
        </div>
      </section>
    </div>
  );
}

/** Nummer (kun når det ikke står i emnet), emne og dato. */
function useMetaParts(item: CustomerCase, date: 'created' | 'last'): (string | null)[] {
  const { t, locale } = useI18n();
  const day = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(
    new Date(date === 'created' ? item.createdAt : item.lastMessageAt),
  );
  return [
    item.subject.includes(`#${item.number}`) ? null : `#${item.number}`,
    item.topic ? t(`contact.topic.${item.topic}`) : t('cases.mail'),
    t(date === 'created' ? 'cases.created' : 'cases.lastMessage', { date: day }),
  ];
}

/** Status, emne og dato i listen under Hjælp. */
export function CaseMeta({
  item,
  date = 'created',
}: {
  item: CustomerCase;
  date?: 'created' | 'last';
}) {
  const parts = useMetaParts(item, date);
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <StatusBadge status={item.status} />
      <Spaced>{parts}</Spaced>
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
  return (
    <span className={`badge ${badgeClass[status]} font-bold`}>{t(`cases.status.${status}`)}</span>
  );
}

/** "I dag kl. 14.02" eller "10. nov. kl. 9.31". Årstal kun et andet år. */
function useWhen(iso: string): string {
  const { t, locale } = useI18n();
  const date = new Date(iso);
  const now = new Date();
  const time = new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(date);
  if (date.toDateString() === now.toDateString()) return t('cases.todayAt', { time });
  const day = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  }).format(date);
  return t('cases.dateAt', { date: day, time });
}

/** Kundens beskeder står rykket ind fra venstre, vores ude til venstre med bordeaux kant. */
function Message({
  message,
  isNew,
  received,
}: {
  message: CustomerCaseMessage;
  isNew: boolean;
  received: boolean;
}) {
  const { t, locale } = useI18n();
  const open = useOpenAttachment();
  const ours = message.direction === 'out';
  const when = useWhen(message.createdAt);
  return (
    <li
      className={`flex flex-col gap-3 rounded-[20px] bg-base-100 px-5 py-4 md:px-6 md:py-5 ${
        ours
          ? 'mr-6 border-[1.5px] border-primary md:mr-24'
          : 'ml-6 border border-base-300 md:ml-24'
      }`}
    >
      {ours ? (
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-15">
          <span
            aria-hidden
            className="sv-display flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-base text-primary-content"
          >
            {(message.staffName ?? t('cases.us')).charAt(0)}
          </span>
          {/* "Tobias fra Storvify", eller kun "Storvify", når profilen ikke har et navn. */}
          {message.staffName ? (
            <span>
              <strong className="text-base">{message.staffName}</strong>{' '}
              <span className="sv-muted">{t('cases.fromUs')}</span>
            </span>
          ) : (
            <strong className="text-base">{t('cases.us')}</strong>
          )}
          {/* Alle vores svar skrives af en medarbejder (sentBy i support_messages). */}
          <span className="inline-flex items-center gap-1.5 rounded-selector border border-base-300 bg-base-200 px-2.5 text-13 font-medium">
            <UserIcon className="size-3.5" />
            {t('cases.human')}
          </span>
          <span className="ml-auto flex items-center gap-2.5">
            {isNew && (
              <span className="rounded-selector bg-secondary px-2.5 text-13 font-bold text-secondary-content">
                {t('cases.new')}
              </span>
            )}
            <span className="sv-muted">{when}</span>
          </span>
        </div>
      ) : (
        <p className="flex flex-wrap justify-between gap-x-3 text-15">
          <strong className="text-base">{t('cases.you')}</strong>
          <span className="sv-muted">{when}</span>
        </p>
      )}
      <p className="whitespace-pre-line break-words text-lg leading-relaxed">{message.text}</p>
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
                <span className="sv-muted shrink-0 font-normal no-underline">
                  {formatSize(attachment.size, locale)}
                </span>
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
      {received && (
        <p className="sv-muted flex items-center gap-1.5 text-15">
          <CheckIcon className="size-[18px] shrink-0" />
          {t('cases.received')}
        </p>
      )}
    </li>
  );
}

function ReplyForm({
  number,
  closed,
  replyTo,
}: {
  number: number;
  /** En lukket sag åbnes igen, når kunden skriver. */
  closed: boolean;
  replyTo?: CustomerCaseMessage;
}) {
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
        (attachment) =>
          setUploads((current) => current.map((u) => (u.key === key ? { ...u, attachment } : u))),
        () =>
          setUploads((current) => current.map((u) => (u.key === key ? { ...u, failed: true } : u))),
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
        close();
      },
    });
  };

  const full = uploads.filter((u) => !u.failed).length >= SUPPORT_ATTACHMENTS_PER_MESSAGE;
  const label = t(closed ? 'cases.replyAgain' : 'cases.replyLabel');

  // Mobil: knappen står på siden under beskederne og åbner en skriveskærm i
  // fuld skærm, som kan trækkes ned for at lukke. Teksten og filerne bliver
  // liggende, hvis man lukker den.
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const close = () => dialogRef.current?.close();
  const drag = useDragToClose(close, { query: '(max-width: 767px)' });
  const openWriter = () => {
    dialogRef.current?.showModal();
    fieldRef.current?.focus();
  };

  const field = (
    <textarea
      ref={fieldRef}
      id="case-reply"
      aria-describedby="case-reply-hint"
      value={body}
      onChange={(event) => setBody(event.target.value)}
      placeholder={t('cases.replyPlaceholder')}
      maxLength={5000}
      rows={5}
      className={`${fieldClass} resize-none py-4 text-lg leading-relaxed ${
        drag.mobile ? 'min-h-[200px] flex-1 border-2 border-primary' : 'min-h-[150px]'
      }`}
    />
  );
  const attachInput = (
    <input
      type="file"
      multiple
      accept={SupportAttachmentMimeSchema.options.join(',')}
      onChange={choose}
      disabled={full}
      className="sr-only"
    />
  );
  const sendButton = (
    <button
      type="submit"
      disabled={!parsed.success || uploading || reply.isPending}
      className={`btn btn-primary h-auto min-h-14 px-8 text-lg font-bold ${drag.mobile ? 'flex-1' : ''}`}
    >
      <SendIcon className="size-5" />
      {reply.isPending ? t('support.sending') : t('cases.send')}
    </button>
  );
  const attachHint = (
    <p id="case-reply-hint" className="sv-muted text-15">
      {t('cases.attachHint', { count: SUPPORT_ATTACHMENTS_PER_MESSAGE })}
    </p>
  );
  const notices = (
    <>
      {uploads.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {uploads.map((u) => (
            <li
              key={u.key}
              className="flex min-h-11 max-w-full items-center gap-2 rounded-selector border border-base-300 bg-base-100 py-1 pl-4 pr-1 text-17"
            >
              <PaperclipIcon className="size-5 shrink-0" />
              <span className="break-all">{u.name}</span>
              {!u.attachment && !u.failed && (
                <span className="sv-muted text-15">{t('cases.uploading')}</span>
              )}
              {u.failed && (
                <span className="text-15 font-medium text-error">
                  {t('cases.uploadError', { name: u.name })}
                </span>
              )}
              <button
                type="button"
                onClick={() => setUploads((current) => current.filter((x) => x.key !== u.key))}
                aria-label={t('cases.removeFile', { name: u.name })}
                className="btn btn-ghost btn-circle ml-auto size-11"
              >
                <XIcon className="size-5" />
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
      {reply.isError && (
        <p role="alert" className="text-15 font-medium text-error">
          {t(sendErrorKey(reply.error))}
        </p>
      )}
    </>
  );
  const attachClass = `btn border-0 bg-base-200 hover:bg-base-300 h-auto min-h-14 text-17 font-bold ${full ? 'btn-disabled' : ''}`;
  const reopenHint = closed && <p className="sv-muted text-15">{t('cases.reopenHint')}</p>;

  if (drag.mobile) {
    return (
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={openWriter}
          className="btn btn-primary h-auto min-h-15 w-full text-lg font-bold"
        >
          <PencilIcon className="size-5" />
          {label}
        </button>
        {closed && <p className="sv-muted text-center text-15">{t('cases.reopenHint')}</p>}
        <dialog ref={dialogRef} className="modal modal-bottom" aria-labelledby="case-reply-title">
          <motion.form
            {...drag.sheet}
            onSubmit={submit}
            noValidate
            className="modal-box flex h-dvh max-h-dvh w-full max-w-none flex-col rounded-none bg-base-100 p-0 pt-[env(safe-area-inset-top)]"
          >
            {/* Træk ned i toppen for at lukke. */}
            <div
              {...drag.handle}
              className="flex flex-col items-center border-b border-base-300 px-4 pb-3 pt-2"
            >
              <SheetHandle />
              <div className="flex w-full items-center justify-between gap-3 pt-2">
                <h2 id="case-reply-title" className="text-22 font-bold">
                  <label htmlFor="case-reply">{label}</label>
                </h2>
                <button
                  type="button"
                  onClick={close}
                  className="btn border-0 bg-base-200 hover:bg-base-300 h-auto min-h-12 px-5 text-17 font-bold"
                >
                  <XIcon className="size-5" />
                  {t('cases.close')}
                </button>
              </div>
            </div>
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
              {replyTo && (
                <div className="rounded-selector bg-base-200 px-4 py-3">
                  <p className="sv-muted text-15 font-medium">{t('cases.replyingTo')}</p>
                  <p className="line-clamp-3 text-base leading-snug">
                    <strong>{replyTo.staffName ?? t('cases.us')}:</strong> {replyTo.text}
                  </p>
                </div>
              )}
              {field}
              {attachHint}
              {notices}
            </div>
            <div className="flex gap-3 border-t border-base-300 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
              <label className={`${attachClass} px-5`}>
                <PaperclipIcon className="size-5" />
                <span aria-hidden>{t('cases.attachShort')}</span>
                <span className="sr-only">{t('cases.attach')}</span>
                {attachInput}
              </label>
              {sendButton}
            </div>
          </motion.form>
        </dialog>
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="mt-2 flex flex-col gap-4 rounded-[20px] border border-base-300 bg-base-100 p-6 md:p-7"
      noValidate
    >
      <div className="flex flex-col gap-0.5">
        <h2 className="text-22 font-bold">
          <label htmlFor="case-reply">{label}</label>
        </h2>
        {reopenHint}
      </div>
      {field}
      {notices}
      {/* Knapperne står på samme linje i samme højde, hjælpeteksten under dem. */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <label className={`${attachClass} px-6`}>
          <PaperclipIcon className="size-5" />
          {t('cases.attach')}
          {attachInput}
        </label>
        {sendButton}
      </div>
      {attachHint}
    </form>
  );
}

function formatSize(bytes: number, locale: string): string {
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  return bytes < 1024 * 1024
    ? `${format.format(Math.max(bytes / 1024, 0.1))} kB`
    : `${format.format(bytes / 1024 / 1024)} MB`;
}
