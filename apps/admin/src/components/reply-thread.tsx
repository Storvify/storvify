import {
  useOpenAdminAttachment,
  useSendSupportMessage,
  useUploadAdminAttachment,
  type MessageTarget,
} from '@storvify/api-client';
import {
  StaffAttachmentMimeSchema,
  SUPPORT_ATTACHMENT_MAX_BYTES,
  SUPPORT_ATTACHMENTS_PER_MESSAGE,
  SUPPORT_EMAIL,
  type SupportAttachment,
  type SupportMessage,
  type SupportMessageStatus,
} from '@storvify/shared';
import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { useI18n } from '../i18n/i18n';
import { CloseIcon, FeedbackIcon, ImagePlusIcon, PaperclipIcon, ReplyIcon, SendIcon } from './icons';
import { MessageActions } from './message-actions';
import { alertClass, badgeClass } from './support-parts';

// Status med flade og tekst; "Ikke sendt" får koral, fordi den kræver handling.
const statusBadge: Record<Exclude<SupportMessageStatus, 'received'>, string> = {
  sending: 'bg-base-200',
  sent: 'bg-primary text-primary-content',
  failed: 'bg-secondary font-medium text-secondary-content',
};

/**
 * Tråden under en feedback: beskederne og en knap, der åbner svarfeltet.
 * Henvendelser bygger selv sin visning af MessageList og ReplyComposer, så
 * svarfeltet altid står klar i bunden.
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
    <div className="flex flex-col gap-4">
      {messages.length > 0 && <MessageList messages={messages} />}
      {writing ? (
        <ReplyComposer target={target} to={to} defaultSubject={defaultSubject} onClose={() => setWriting(false)} />
      ) : (
        <button type="button" onClick={() => setWriting(true)} className="btn btn-outline w-full sm:w-auto sm:self-start">
          <ReplyIcon className="size-4" />
          {t('reply.write')}
        </button>
      )}
    </div>
  );
}

/**
 * Beskederne med et skel for hver dag. Har listen en fast højde, ruller den
 * selv, starter ved den nyeste besked og følger med, når der kommer en ny.
 */
export function MessageList({ messages, className = '' }: { messages: SupportMessage[]; className?: string }) {
  const { t, locale } = useI18n();
  const scroller = useRef<HTMLDivElement>(null);
  const day = new Intl.DateTimeFormat(locale, { dateStyle: 'long' });

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  return (
    <div ref={scroller} className={`overflow-y-auto overscroll-contain ${className}`}>
      <ol aria-label={t('reply.thread')} className="flex flex-col gap-4">
        {messages.map((message, i) => {
          const date = day.format(new Date(message.createdAt));
          const newDay = i === 0 || date !== day.format(new Date(messages[i - 1]!.createdAt));
          return (
            <Fragment key={message.id}>
              {newDay && (
                <li aria-hidden className="flex items-center gap-3 text-[13px]">
                  <span className="h-px flex-1 bg-base-300" />
                  <span className="sv-muted">{date}</span>
                  <span className="h-px flex-1 bg-base-300" />
                </li>
              )}
              <MessageItem message={message} />
            </Fragment>
          );
        })}
      </ol>
    </div>
  );
}

// Kundens beskeder står til venstre på baggrunden, vores til højre på base-300.
function MessageItem({ message }: { message: SupportMessage }) {
  const { t, locale } = useI18n();
  const [full, setFull] = useState(false);
  const ours = message.direction === 'out';
  const who = ours ? (message.sentBy ?? t('reply.unknownSender')) : (message.fromName ?? message.fromEmail);
  const time = new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(new Date(message.createdAt));

  // Knappen med beskedens handlinger står lige ud for boblen, på den side der vender ind mod midten.
  return (
    <li className={`group flex max-w-[88%] items-start gap-1 sm:max-w-[75%] ${ours ? 'flex-row-reverse self-end' : 'self-start'}`}>
      <div
        className={`min-w-0 space-y-2 p-4 sm:p-5 ${
          ours
            ? 'rounded-[20px_20px_6px_20px] bg-base-300'
            : 'rounded-[20px_20px_20px_6px] border border-base-300 bg-base-100'
        }`}
      >
        <p className="sv-muted text-[13px]">{t('reply.sentBy', { name: who, date: time })}</p>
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
        {/* Status står under vores beskeder, som i en chat. */}
        {message.status !== 'received' && (
          <p className="flex justify-end pt-1">
            <span className={`${badgeClass} ${statusBadge[message.status]}`}>{t(`reply.status.${message.status}`)}</span>
          </p>
        )}
        {message.feedbackId && (
          <p className="flex pt-1">
            <span className={`${badgeClass} gap-1.5 bg-primary/15`}>
              <FeedbackIcon className="size-3.5" />
              {t('message.feedbackCreated')}
            </span>
          </p>
        )}
      </div>
      <MessageActions message={message} />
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

type Image = { attachment: SupportAttachment; preview: string };

const IMAGE_TYPES: readonly string[] = StaffAttachmentMimeSchema.options;

/**
 * Billeder til et svar. Hvert billede uploades til tråden med det samme, så
 * svaret kun skal sende id'erne. Kun JPG og PNG på højst 10 MB, som Brevo kan
 * vedhæfte; api'en tjekker det også. Forhåndsvisningen er en lokal URL, der
 * frigives igen.
 */
function useImages(threadId: string | null) {
  const upload = useUploadAdminAttachment(threadId ?? '');
  const [images, setImages] = useState<Image[]>([]);
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState<'reply.imageError' | 'reply.imageLimit' | null>(null);
  const previews = useRef<string[]>([]);

  useEffect(() => () => previews.current.forEach((url) => URL.revokeObjectURL(url)), []);

  const add = async (files: File[]) => {
    if (!threadId || files.length === 0) return;
    setError(null);
    const room = SUPPORT_ATTACHMENTS_PER_MESSAGE - images.length - uploading;
    if (files.length > room) setError('reply.imageLimit');
    for (const file of files.slice(0, Math.max(room, 0))) {
      if (!IMAGE_TYPES.includes(file.type) || file.size > SUPPORT_ATTACHMENT_MAX_BYTES) {
        setError('reply.imageError');
        continue;
      }
      setUploading((n) => n + 1);
      try {
        const attachment = await upload.mutateAsync(file);
        const preview = URL.createObjectURL(file);
        previews.current.push(preview);
        setImages((current) => [...current, { attachment, preview }]);
      } catch {
        setError('reply.imageError');
      } finally {
        setUploading((n) => n - 1);
      }
    }
  };

  const remove = (id: string) => setImages((current) => current.filter((image) => image.attachment.id !== id));
  const clear = () => setImages([]);
  return { enabled: threadId !== null, images, uploading, error, add, remove, clear };
}

/**
 * Svarfeltet. Svaret sendes via Brevo fra support@storvify.com med trådens
 * reply-adresse, så kundens svar kommer ind i samme tråd (#58). Emnet er
 * foreslået og kan rettes. Cmd/Ctrl+Enter sender. Kom mailen ikke afsted,
 * bliver teksten stående, så den kan sendes igen. Med onClose er der en
 * Annuller-knap, og feltet lukkes, når svaret er sendt; ellers tømmes det.
 */
export function ReplyComposer({
  target,
  to,
  defaultSubject,
  onClose,
}: {
  target: MessageTarget;
  to: string;
  defaultSubject: string;
  onClose?: () => void;
}) {
  const { t } = useI18n();
  const send = useSendSupportMessage(target);
  const [subject, setSubject] = useState(defaultSubject);
  const [editSubject, setEditSubject] = useState(false);
  const [body, setBody] = useState('');
  const form = useRef<HTMLFormElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  // Billeder kræver en tråd at ligge i; det første svar på en feedback har ingen endnu.
  const images = useImages('thread' in target ? target.thread : null);
  const sent = send.data?.messages.at(-1);
  const failed = send.isError || sent?.status === 'failed';

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!body.trim() || send.isPending || images.uploading > 0) return;
    const attachmentIds = images.images.map((image) => image.attachment.id);
    send.mutate(
      { subject, body, ...(attachmentIds.length > 0 && { attachmentIds }) },
      {
        onSuccess: (thread) => {
          if (thread.messages.at(-1)?.status !== 'sent') return;
          setBody('');
          images.clear();
          onClose?.();
        },
      },
    );
  };

  // Billeder kan også sættes ind med Cmd+V eller trækkes ind i feltet.
  const onlyImages = (files: (File | null)[]) =>
    files.filter((file): file is File => file !== null && file.type.startsWith('image/'));
  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const files = onlyImages(Array.from(event.clipboardData.items, (item) => item.getAsFile()));
    if (!images.enabled || files.length === 0) return;
    event.preventDefault();
    void images.add(files);
  };
  const onDrop = (event: DragEvent<HTMLFormElement>) => {
    if (!images.enabled) return;
    event.preventDefault();
    void images.add(onlyImages(Array.from(event.dataTransfer.files)));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      form.current?.requestSubmit();
    }
  };

  return (
    <form
      ref={form}
      onSubmit={submit}
      onDragOver={(event) => images.enabled && event.preventDefault()}
      onDrop={onDrop}
      className="space-y-3 rounded-[20px] border border-base-300 bg-base-100 p-3 sm:p-4"
    >
      <div className="sv-muted flex flex-wrap items-center gap-x-2 gap-y-1 px-1 text-[13px]">
        <span className="break-all">
          {t('reply.to', { email: to })} · {t('reply.from', { email: SUPPORT_EMAIL })}
        </span>
        {!editSubject && (
          <>
            <span aria-hidden>·</span>
            <span className="min-w-0 truncate">
              {t('reply.subject')}: {subject}
            </span>
            <button
              type="button"
              onClick={() => setEditSubject(true)}
              className="font-medium text-base-content underline underline-offset-4 hover:opacity-80"
            >
              {t('reply.editSubject')}
            </button>
          </>
        )}
      </div>
      {editSubject && (
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">{t('reply.subject')}</span>
          <input required maxLength={200} value={subject} onChange={(event) => setSubject(event.target.value)} className="input w-full" />
        </label>
      )}
      <label className="block">
        <span className="sr-only">{t('reply.body')}</span>
        <textarea
          required
          rows={3}
          maxLength={20000}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          placeholder={t('reply.placeholder')}
          className="textarea max-h-64 min-h-24 w-full text-base leading-relaxed field-sizing-content"
        />
      </label>
      {(images.images.length > 0 || images.uploading > 0) && (
        <ul className="flex flex-wrap gap-2" aria-label={t('reply.images')}>
          {images.images.map(({ attachment, preview }) => (
            <li key={attachment.id} className="relative">
              <img src={preview} alt={attachment.name} className="size-20 rounded-xl border border-base-300 object-cover" />
              <button
                type="button"
                onClick={() => images.remove(attachment.id)}
                aria-label={t('reply.removeImage', { name: attachment.name })}
                className="btn btn-circle btn-xs absolute -right-2 -top-2 border-base-300 bg-base-100"
              >
                <CloseIcon className="size-3.5" />
              </button>
            </li>
          ))}
          {Array.from({ length: images.uploading }, (_, i) => (
            <li key={`uploading-${i}`} aria-label={t('reply.uploading')}>
              <span className="skeleton block size-20 rounded-xl bg-base-300" />
            </li>
          ))}
        </ul>
      )}
      {images.error && (
        <p role="alert" className={alertClass}>
          {t(images.error, { count: SUPPORT_ATTACHMENTS_PER_MESSAGE })}
        </p>
      )}
      {failed && (
        <p role="alert" className={alertClass}>
          {t(send.isError ? 'reply.error' : 'reply.failed')}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {images.enabled && (
          <>
            <input
              ref={picker}
              type="file"
              accept={IMAGE_TYPES.join(',')}
              multiple
              className="hidden"
              onChange={(event) => {
                void images.add(Array.from(event.target.files ?? []));
                event.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => picker.current?.click()}
              disabled={images.images.length + images.uploading >= SUPPORT_ATTACHMENTS_PER_MESSAGE}
              className="btn btn-ghost btn-sm"
            >
              <ImagePlusIcon className="size-[18px]" />
              {t('reply.attachImage')}
            </button>
          </>
        )}
        <span className="sv-muted mr-auto hidden px-1 text-[13px] sm:inline">{t('reply.sendHint')}</span>
        {onClose && (
          <button type="button" onClick={onClose} disabled={send.isPending} className="btn border-base-300 bg-transparent font-normal">
            {t('reply.cancel')}
          </button>
        )}
        <button type="submit" disabled={send.isPending || !body.trim() || images.uploading > 0} className="btn btn-primary">
          <SendIcon className="size-4" />
          {t(send.isPending ? 'reply.sending' : 'reply.send')}
        </button>
      </div>
    </form>
  );
}
