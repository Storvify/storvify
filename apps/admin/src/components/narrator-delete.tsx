import { useDeleteForNarrator } from '@storvify/api-client';
import { ADMIN_NOTE_MAX, DELETED_BOOK_PURGE_DAYS } from '@storvify/shared';
import { useState, type FormEvent } from 'react';
import { useI18n } from '../i18n/i18n';
import { alertClass, softButton } from './support-parts';

/** Slet en overdraget bog, når fortælleren beder om det (docs/DOMAIN.md, "Giv bogen videre"). */
export function NarratorDelete({ customerId, bookId }: { customerId: string; bookId: string }) {
  const { t } = useI18n();
  const remove = useDeleteForNarrator(customerId, bookId);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [checked, setChecked] = useState(false);

  if (!open) {
    return (
      <button type="button" className={softButton} onClick={() => setOpen(true)}>
        {t('narrator.title')}
      </button>
    );
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    remove.mutate({ note: note.trim() });
  }

  return (
    <form onSubmit={submit} className="space-y-5" aria-label={t('narrator.title')}>
      <p className="text-[15px]">{t('narrator.lead')}</p>
      <label className="block space-y-2">
        <span className="text-[15px] font-medium">{t('narrator.note')}</span>
        <textarea
          autoFocus
          className="textarea w-full"
          rows={2}
          required
          maxLength={ADMIN_NOTE_MAX}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
        <span className="sv-muted block text-[15px]">{t('narrator.noteHelp')}</span>
      </label>
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => setChecked(event.target.checked)}
          className="checkbox checkbox-primary shrink-0"
        />
        <span className="font-medium">{t('narrator.confirm')}</span>
      </label>
      <p className="sv-muted text-[15px]">{t('narrator.after', { days: DELETED_BOOK_PURGE_DAYS })}</p>
      {remove.isError && <p className={alertClass}>{t('narrator.error')}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost">
          {t('issue.cancel')}
        </button>
        <button type="submit" disabled={!checked || !note.trim() || remove.isPending} className="btn btn-primary">
          {t('narrator.submit')}
        </button>
      </div>
    </form>
  );
}
