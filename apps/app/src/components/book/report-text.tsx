import { useBookChapters, useReportChapter } from '@storvify/api-client';
import {
  CHAPTER_REPORT_NOTE_MAX,
  ChapterReportReasonSchema,
  type BookChapter,
  type ChapterReportReason,
} from '@storvify/shared';
import { motion } from 'motion/react';
import { useEffect, useId, useRef, useState } from 'react';
import { useI18n } from '../../i18n/i18n';
import { FlagIcon, NotSaidIcon, PencilIcon, XIcon } from '../icons';
import { SheetHandle, useDragToClose } from '../ui/drag-to-close';
import { FormError } from '../ui/form-error';
import { Box } from './chapter-request';

// Meldinger om bogens tekst (docs/BOOK_PIPELINE.md, "Meldinger om teksten").
// I gennemlæsningen står valgene under det afsnit, man trykker på. Hvor
// teksten ikke kan ændres (smagsprøven og en færdig bog), åbner et link et ark.

type Paragraph = BookChapter['paragraphs'][number];

/** Det, brugeren vil med et afsnit i gennemlæsningen. */
export type ParagraphAction = 'change' | 'notSaid' | 'report';

const ACTIONS = [
  { action: 'change', Icon: PencilIcon, label: 'request.open' },
  { action: 'notSaid', Icon: NotSaidIcon, label: 'report.notSaid' },
  { action: 'report', Icon: FlagIcon, label: 'report.open' },
] as const;

export function ParagraphActions({
  onChoose,
  onClose,
}: {
  onChoose: (action: ParagraphAction) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  // På mobil åbner valgene ofte under skærmkanten, så de rulles frem.
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, []);
  return (
    <Box inline ref={box}>
      <BoxTitle title={t('report.choose')} onClose={onClose} />
      <div className="flex flex-col gap-2">
        {ACTIONS.map(({ action, Icon, label }) => (
          <button
            key={action}
            type="button"
            onClick={() => onChoose(action)}
            className="flex min-h-14 items-center gap-3 rounded-2xl bg-base-100 px-4 py-3 text-left text-[17px] font-medium transition-colors hover:bg-base-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-base-content"
          >
            <Icon className="size-5 shrink-0" />
            {t(label)}
          </button>
        ))}
      </div>
    </Box>
  );
}

/** "Anmeld teksten" under afsnittet. Bagefter kan det også skrives om. */
export function ReportPanel({
  bookId,
  index,
  paragraphId,
  onChange,
  onClose,
}: {
  bookId: string;
  index: number;
  paragraphId: string;
  onChange: () => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [sent, setSent] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, []);
  return (
    <Box inline ref={box}>
      <BoxTitle title={t(sent ? 'report.thanks' : 'report.title')} onClose={onClose} />
      {sent ? (
        <>
          <p className="text-[17px]">{t('report.rewrite')}</p>
          <div className="mt-1 flex flex-col gap-2 sm:flex-row">
            <button type="button" onClick={onChange} className="btn btn-primary btn-lg text-lg sm:flex-1 font-medium">
              {t('request.open')}
            </button>
            <button type="button" onClick={onClose} className="btn btn-ghost btn-lg text-lg sm:flex-1 font-medium">
              {t('report.leave')}
            </button>
          </div>
        </>
      ) : (
        <ReportForm
          bookId={bookId}
          index={index}
          paragraphId={paragraphId}
          // "Det har jeg ikke sagt" er et valg for sig i gennemlæsningen.
          reasons={ChapterReportReasonSchema.exclude(['not_said']).options}
          rowClass="bg-base-100"
          onSent={() => setSent(true)}
        />
      )}
    </Box>
  );
}

/** Linket, hvor teksten kun kan læses. `shown` er afsnittene på skærmen. */
export function ReportTextLink({
  bookId,
  index,
  shown,
}: {
  bookId: string;
  index: number;
  shown?: (paragraph: Paragraph) => boolean;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn btn-ghost gap-2 self-center rounded-full text-[15px] font-medium sv-muted"
      >
        <FlagIcon className="size-4" />
        {t('report.link')}
      </button>
      {open && <ReportSheet bookId={bookId} index={index} shown={shown} onClose={() => setOpen(false)} />}
    </>
  );
}

// Et bundark på mobil og en dialog midt på skærmen fra sm (docs/STYLEGUIDE.md,
// "Ark og modaler").
function ReportSheet({
  bookId,
  index,
  shown = () => true,
  onClose,
}: {
  bookId: string;
  index: number;
  shown?: (paragraph: Paragraph) => boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const drag = useDragToClose(() => ref.current?.close());
  const { data, isPending } = useBookChapters(bookId);
  const paragraphs = data?.chapters.find((c) => c.index === index)?.paragraphs.filter(shown) ?? [];
  const [picked, setPicked] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  // Er der kun ét afsnit, er der intet at vælge.
  const paragraphId = paragraphs.length === 1 ? paragraphs[0]!.id : picked;
  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className="modal modal-bottom sm:modal-middle"
      aria-labelledby={titleId}
      onClose={onClose}
    >
      <motion.div
        {...drag.sheet}
        className="modal-box flex max-h-[90dvh] flex-col bg-base-100 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:max-w-lg sm:p-8"
      >
        <div {...drag.handle} className="-mx-6 -mt-6 flex justify-center pb-4 pt-4 sm:hidden">
          <SheetHandle />
        </div>
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} aria-live="polite" className="sv-display text-[26px] leading-tight">
            {t(sent ? 'report.thanks' : paragraphId ? 'report.title' : 'report.pick')}
          </h2>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label={t('request.close')}
            className="btn btn-ghost btn-circle -mt-1 -mr-2"
          >
            <XIcon className="size-5" />
          </button>
        </div>
        <div className="-mx-1 mt-4 flex flex-col gap-3 overflow-y-auto px-1 pb-1">
          {sent ? (
            <button
              type="button"
              onClick={() => ref.current?.close()}
              className="btn btn-primary btn-lg rounded-full text-lg font-medium"
            >
              {t('request.close')}
            </button>
          ) : paragraphId ? (
            <ReportForm
              bookId={bookId}
              index={index}
              paragraphId={paragraphId}
              reasons={ChapterReportReasonSchema.options}
              rowClass="bg-base-200"
              onSent={() => setSent(true)}
            />
          ) : isPending ? (
            <span className="loading loading-spinner self-center" />
          ) : paragraphs.length === 0 ? (
            <FormError>{t('report.error')}</FormError>
          ) : (
            paragraphs.map((paragraph) => (
              <button
                key={paragraph.id}
                type="button"
                onClick={() => setPicked(paragraph.id)}
                className="shrink-0 rounded-2xl bg-base-200 px-4 py-3 text-left text-[17px] leading-relaxed hover:bg-base-300 focus-visible:outline-2 focus-visible:outline-base-content"
              >
                <span className="line-clamp-3">{paragraph.text}</span>
              </button>
            ))
          )}
        </div>
      </motion.div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t('request.close')}</button>
      </form>
    </dialog>
  );
}

// Grunden til meldingen. Kun "Noget andet" har et tekstfelt.
function ReportForm({
  bookId,
  index,
  paragraphId,
  reasons,
  rowClass,
  onSent,
}: {
  bookId: string;
  index: number;
  paragraphId: string;
  reasons: readonly ChapterReportReason[];
  // Valgenes flade, så de skiller sig ud fra det, formularen står på.
  rowClass: string;
  onSent: () => void;
}) {
  const { t } = useI18n();
  const report = useReportChapter(bookId);
  const [reason, setReason] = useState<ChapterReportReason | null>(null);
  const [note, setNote] = useState('');

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!reason) return;
        report.mutate(
          { index, paragraphId, reason, note: reason === 'other' ? note : undefined },
          { onSuccess: onSent },
        );
      }}
    >
      <fieldset disabled={report.isPending} className="flex flex-col gap-2">
        <legend className="sr-only">{t('report.title')}</legend>
        {reasons.map((option) => (
          <label
            key={option}
            className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl px-4 py-3 text-[17px] has-checked:bg-primary/10 has-focus-visible:outline-2 has-focus-visible:outline-base-content ${rowClass}`}
          >
            <input
              type="radio"
              name="report-reason"
              className="radio radio-primary radio-sm"
              checked={reason === option}
              onChange={() => setReason(option)}
            />
            {t(`report.reason.${option}`)}
          </label>
        ))}
      </fieldset>
      {reason === 'other' && (
        <textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={CHAPTER_REPORT_NOTE_MAX}
          rows={3}
          aria-label={t('report.notePlaceholder')}
          placeholder={t('report.notePlaceholder')}
          className="textarea w-full rounded-xl px-4 py-3 text-[17px]"
        />
      )}
      <p className="text-[15px] sv-muted">{t('report.privacy')}</p>
      {report.isError && <FormError>{t('report.error')}</FormError>}
      <button
        type="submit"
        disabled={!reason || report.isPending}
        className="btn btn-primary btn-lg text-lg font-medium"
      >
        {report.isPending && <span className="loading loading-spinner loading-sm" />}
        {t('report.send')}
      </button>
    </form>
  );
}

function BoxTitle({ title, onClose }: { title: string; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <div className="flex items-start justify-between gap-3">
      <p aria-live="polite" className="text-[17px] font-bold">
        {title}
      </p>
      <button
        type="button"
        onClick={onClose}
        aria-label={t('request.close')}
        title={t('request.close')}
        className="btn btn-ghost btn-circle btn-sm -mr-1 -mt-1 sv-muted"
      >
        <XIcon className="size-5" />
      </button>
    </div>
  );
}
