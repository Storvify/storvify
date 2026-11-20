import { useCreateChapterRequest, useDecideChapterRequest } from '@storvify/api-client';
import type { ChapterRequest } from '@storvify/shared';
import { useState, type ReactNode } from 'react';
import { useI18n } from '../../i18n/i18n';
import type { DraftKey } from '../../lib/answer-draft';
import { deleteTextDraft, loadTextDraft, saveTextDraft } from '../../lib/text-draft';
import { useRecorder } from '../../lib/use-recorder';
import { FormError } from '../ui/form-error';
import { MicIcon, SendIcon } from '../icons';
import { RecordingPanel } from '../recording/recording-panel';

// "Bed om en ændring" nederst på et kapitel i gennemlæsningen
// (docs/BOOK_PIPELINE.md, "Gennemlæsning og lås"). Brugeren fortæller sit
// ønske, eller skriver det i feltet under mikrofonen; AI'en laver et forslag, som brugeren beholder eller
// fortryder. Selve forslaget vises i kapitlets tekst (ReviewChapter).

export function ChapterRequestPanel({
  bookId,
  index,
  request,
  draftKey,
}: {
  bookId: string;
  index: number;
  request: ChapterRequest | null;
  // Hvor det skrevne ønske ligger som kladde (lib/text-draft.ts).
  draftKey: DraftKey;
}) {
  const { t } = useI18n();
  const decide = useDecideChapterRequest(bookId);

  if (request?.status === 'pending') {
    return (
      <Box>
        <p className="flex items-center gap-3 text-[17px]" aria-live="polite">
          <span className="loading loading-spinner loading-sm" />
          {t('request.pending')}
        </p>
        {request.wish && <Wish text={request.wish} />}
      </Box>
    );
  }

  if (request?.status === 'proposed') {
    return (
      <Box>
        <p className="text-[17px] font-bold">{t('request.proposed')}</p>
        {request.wish && <Wish text={request.wish} />}
        {decide.isError && <FormError>{t('request.decideError')}</FormError>}
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => decide.mutate({ requestId: request.id, keep: true })}
            disabled={decide.isPending}
            className="btn btn-primary btn-lg flex-1 text-lg font-medium"
          >
            {t('request.keep')}
          </button>
          <button
            type="button"
            onClick={() => decide.mutate({ requestId: request.id, keep: false })}
            disabled={decide.isPending}
            className="btn btn-ghost btn-lg flex-1 border-base-300 text-lg font-medium"
          >
            {t('request.discard')}
          </button>
        </div>
      </Box>
    );
  }

  // Et ønske, AI'en ikke kunne bruge, vises over feltet, så brugeren kan prøve igen.
  const notice =
    request?.status === 'unclear'
      ? t('request.unclear')
      : request?.status === 'failed'
        ? t('request.failed')
        : null;
  return <RequestForm bookId={bookId} index={index} notice={notice} draftKey={draftKey} />;
}

function RequestForm({
  bookId,
  index,
  notice,
  draftKey,
}: {
  bookId: string;
  index: number;
  notice: string | null;
  draftKey: DraftKey;
}) {
  const { t } = useI18n();
  // Feltet åbnes med en knap, så kapitlet ikke slutter med et skema.
  const [open, setOpen] = useState(notice !== null);
  // Det skrevne ønske ligger som kladde (lib/text-draft.ts), så det står der
  // igen næste gang.
  const [text, setText] = useState(() => loadTextDraft(draftKey));
  const recorder = useRecorder();
  const create = useCreateChapterRequest(bookId, index);

  // Det skrevne bliver stående, når en optagelse kasseres; det tømmes først,
  // når ønsket er sendt.
  function reset() {
    recorder.reset();
    create.reset();
  }
  function send() {
    if (!recorder.recording) return;
    const { blob, durationMs } = recorder.recording;
    create.mutate({ audio: blob, durationMs }, { onSuccess: reset });
  }
  function sendWritten() {
    create.mutate(
      { text },
      {
        onSuccess: () => {
          deleteTextDraft(draftKey);
          setText('');
          reset();
        },
      },
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn btn-ghost btn-lg mt-10 w-full border-base-300 text-lg font-medium sm:w-auto sm:self-start"
      >
        {t('request.open')}
      </button>
    );
  }

  return (
    <Box>
      <p className="text-[17px] font-bold">{t('request.title')}</p>
      <p className="text-[15px] leading-relaxed sv-muted">{t('request.lead')}</p>
      {notice && (
        <div role="status" className="alert alert-warning alert-soft text-[15px]">
          {notice}
        </div>
      )}
      {(recorder.error || create.isError) && (
        <div role="alert" className="alert alert-error alert-soft text-[15px]">
          {t(
            create.isError
              ? 'request.sendError'
              : recorder.error === 'denied'
                ? 'interview.micDenied'
                : 'interview.micFailed',
          )}
        </div>
      )}

      {recorder.state === 'recording' && (
        <RecordingPanel
          analyser={recorder.analyser}
          time={formatTime(recorder.seconds)}
          onStop={() => recorder.stop()}
        />
      )}

      {recorder.state === 'idle' && (
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={() => void recorder.start()}
            aria-label={t('request.record')}
            className="btn btn-primary btn-circle size-16"
          >
            <MicIcon className="size-7" />
          </button>
          <p className="text-[15px] sv-muted">{t('request.record')}</p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              sendWritten();
            }}
            className="mt-1 flex w-full items-end gap-2"
          >
            <label className="sr-only" htmlFor={`request-${index}`}>
              {t('request.title')}
            </label>
            <textarea
              id={`request-${index}`}
              rows={2}
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                saveTextDraft(draftKey, event.target.value);
              }}
              placeholder={t('request.placeholder')}
              maxLength={1000}
              className="textarea min-h-0 w-full flex-1 resize-none rounded-xl px-4 py-3 text-[17px] leading-relaxed [field-sizing:content]"
            />
            <button
              type="submit"
              disabled={!text.trim() || create.isPending}
              aria-label={t('request.send')}
              title={t('request.send')}
              className="btn btn-primary btn-circle size-12 shrink-0"
            >
              {create.isPending ? (
                <span className="loading loading-spinner loading-sm" />
              ) : (
                <SendIcon className="size-5" />
              )}
            </button>
          </form>
        </div>
      )}

      {recorder.state === 'recorded' && (
        <>
          <p className="text-[15px]" aria-live="polite">
            {t('request.recorded')}{' '}
            <span className="tabular-nums sv-muted">{formatTime(recorder.seconds)}</span>
          </p>
          <SendButton onClick={send} disabled={create.isPending} pending={create.isPending} />
          <button
            type="button"
            onClick={reset}
            disabled={create.isPending}
            className="btn btn-ghost w-full text-base font-medium"
          >
            {t('interview.redo')}
          </button>
        </>
      )}

    </Box>
  );
}

function SendButton({
  onClick,
  disabled,
  pending,
}: {
  onClick: () => void;
  disabled: boolean;
  pending: boolean;
}) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="btn btn-primary btn-lg w-full text-lg font-medium"
    >
      {pending && <span className="loading loading-spinner loading-sm" />}
      {t('request.send')}
    </button>
  );
}

function Box({ children }: { children: ReactNode }) {
  return (
    <div className="mt-10 flex max-w-3xl flex-col gap-3 rounded-3xl border border-base-300 bg-base-200 p-5">
      {children}
    </div>
  );
}

function Wish({ text }: { text: string }) {
  const { t } = useI18n();
  return (
    <p className="text-[15px] leading-relaxed sv-muted">
      {t('request.yourWish', { wish: text })}
    </p>
  );
}

function formatTime(total: number) {
  const minutes = Math.floor(total / 60);
  const seconds = String(total % 60).padStart(2, '0');
  return `${minutes}:${seconds}`;
}
